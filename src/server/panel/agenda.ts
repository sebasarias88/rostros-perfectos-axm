import { createServerFn } from '@tanstack/react-start'
import { and, asc, eq, gte, like, lt, or } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import {
  appointments,
  clients,
  paymentMethods,
  payments,
  products,
  reminders,
  resources,
  serviceSupplies,
  services,
  staff,
  stockMovements,
} from '#/db/schema'
import { appointmentCode, normalizePhone } from '#/lib/codes'
import { DAY_MS, bogotaToUtc, fmt, utcToBogota } from '#/lib/time'
import { findSlots } from '../availability'
import { requireStaff } from '../guard.server'

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const getAgendaDay = createServerFn({ method: 'GET' })
  .validator(z.object({ date: dateStr }))
  .handler(async ({ data }) => {
    const me = await requireStaff()
    const db = getDb()
    const start = new Date(bogotaToUtc(data.date))
    const end = new Date(bogotaToUtc(data.date) + DAY_MS)
    const where = [gte(appointments.startsAt, start), lt(appointments.startsAt, end)]
    // Professionals only see their own appointments.
    if (me.role === 'professional') where.push(eq(appointments.staffId, me.staffId))
    const rows = await db
      .select({
        id: appointments.id,
        code: appointments.code,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        priceCop: appointments.priceCop,
        depositCop: appointments.depositCop,
        depositStatus: appointments.depositStatus,
        depositProofKey: appointments.depositProofKey,
        clientNote: appointments.clientNote,
        internalNote: appointments.internalNote,
        channel: appointments.channel,
        clientId: clients.id,
        clientName: clients.fullName,
        clientPhone: clients.phone,
        serviceName: services.name,
        serviceIsPublic: services.isPublic,
        staffName: staff.name,
        staffColor: staff.color,
        resourceName: resources.name,
      })
      .from(appointments)
      .innerJoin(clients, eq(appointments.clientId, clients.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .leftJoin(staff, eq(appointments.staffId, staff.id))
      .leftJoin(resources, eq(appointments.resourceId, resources.id))
      .where(and(...where))
      .orderBy(asc(appointments.startsAt))
    const paid = await db
      .select({ appointmentId: payments.appointmentId, amountCop: payments.amountCop })
      .from(payments)
      .where(and(gte(payments.paidAt, new Date(start.getTime() - 60 * DAY_MS)), lt(payments.paidAt, end)))
    return rows.map((r) => ({
      ...r,
      startsAt: r.startsAt.getTime(),
      endsAt: r.endsAt.getTime(),
      paidCop: paid.filter((p) => p.appointmentId === r.id).reduce((a, p) => a + p.amountCop, 0),
    }))
  })

export const setAppointmentStatus = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string(),
      status: z.enum(['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show']),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff()
    const db = getDb()
    const [appt] = await db.select().from(appointments).where(eq(appointments.id, data.id)).limit(1)
    if (!appt) throw new Error('Cita no encontrada')
    await db.update(appointments).set({ status: data.status }).where(eq(appointments.id, data.id))

    if (data.status === 'cancelled' || data.status === 'no_show') {
      await db
        .update(reminders)
        .set({ status: 'skipped' })
        .where(and(eq(reminders.appointmentId, data.id), eq(reminders.status, 'pending')))
    }

    if (data.status === 'completed' && appt.status !== 'completed') {
      await onCompleted(appt.id, appt.clientId, appt.serviceId, appt.startsAt)
    }
    return { ok: true }
  })

/** Completing a visit: discount supplies, update last visit, schedule touch-up reminder. */
async function onCompleted(appointmentId: string, clientId: string, serviceId: string, startsAt: Date) {
  const db = getDb()
  const supplies = await db.select().from(serviceSupplies).where(eq(serviceSupplies.serviceId, serviceId))
  for (const s of supplies) {
    const [p] = await db.select().from(products).where(eq(products.id, s.productId)).limit(1)
    if (!p) continue
    await db.update(products).set({ stockQty: p.stockQty - s.qty }).where(eq(products.id, p.id))
    await db.insert(stockMovements).values({
      productId: p.id,
      qtyDelta: -s.qty,
      reason: 'usage',
      appointmentId,
    })
  }
  await db.update(clients).set({ lastVisitAt: startsAt }).where(eq(clients.id, clientId))
  const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1)
  const [client] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1)
  if (svc?.touchUpDays && client) {
    await db.insert(reminders).values({
      kind: 'touch_up',
      clientId,
      appointmentId,
      dueAt: new Date(startsAt.getTime() + svc.touchUpDays * DAY_MS),
      message: `Hola ${client.fullName.split(' ')[0]}, ya es momento de tu retoque de ${svc.name}. ¿Te agendamos? Responde este mensaje o reserva en línea.`,
    })
  }
}

export const verifyDeposit = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), method: z.enum(paymentMethods) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    const db = getDb()
    const [appt] = await db.select().from(appointments).where(eq(appointments.id, data.id)).limit(1)
    if (!appt) throw new Error('Cita no encontrada')
    if (appt.depositStatus === 'verified') return { ok: true }
    await db
      .update(appointments)
      .set({ depositStatus: 'verified', status: appt.status === 'pending' ? 'confirmed' : appt.status })
      .where(eq(appointments.id, appt.id))
    if (appt.depositCop > 0) {
      await db.insert(payments).values({
        kind: 'deposit',
        amountCop: appt.depositCop,
        method: data.method,
        appointmentId: appt.id,
        clientId: appt.clientId,
        paidAt: new Date(),
        notes: 'Abono verificado',
      })
    }
    return { ok: true }
  })

export const registerPayment = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      appointmentId: z.string(),
      amountCop: z.number().int().positive().max(50_000_000),
      method: z.enum(paymentMethods),
      complete: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    const db = getDb()
    const [appt] = await db.select().from(appointments).where(eq(appointments.id, data.appointmentId)).limit(1)
    if (!appt) throw new Error('Cita no encontrada')
    await db.insert(payments).values({
      kind: 'service',
      amountCop: data.amountCop,
      method: data.method,
      appointmentId: appt.id,
      clientId: appt.clientId,
      paidAt: new Date(),
    })
    if (data.complete && appt.status !== 'completed') {
      await db.update(appointments).set({ status: 'completed' }).where(eq(appointments.id, appt.id))
      await onCompleted(appt.id, appt.clientId, appt.serviceId, appt.startsAt)
    }
    return { ok: true }
  })

export const saveInternalNote = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), note: z.string().max(1000) }))
  .handler(async ({ data }) => {
    await requireStaff()
    await getDb().update(appointments).set({ internalNote: data.note || null }).where(eq(appointments.id, data.id))
    return { ok: true }
  })

/** Signed link to a private receipt (deposit proof), valid only through the panel. */
export const getProofUrl = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    return { url: `/api/panel/proof/${data.id}` }
  })

/* ─────────────── New appointment from the panel ─────────────── */

export const getPanelBookingOptions = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff()
  const db = getDb()
  const list = await db
    .select({
      id: services.id,
      name: services.name,
      isPublic: services.isPublic,
      durationMin: services.durationMin,
      priceCop: services.priceCop,
    })
    .from(services)
    .where(eq(services.isActive, true))
    .orderBy(services.sortOrder)
  return { services: list }
})

export const searchClients = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().trim().min(2).max(60) }))
  .handler(async ({ data }) => {
    await requireStaff()
    const term = `%${data.q}%`
    const digits = data.q.replace(/\D/g, '')
    return getDb()
      .select({ id: clients.id, fullName: clients.fullName, phone: clients.phone })
      .from(clients)
      .where(digits.length >= 3 ? or(like(clients.fullName, term), like(clients.phone, `%${digits}%`)) : like(clients.fullName, term))
      .limit(8)
  })

export const getPanelSlots = createServerFn({ method: 'GET' })
  .validator(z.object({ serviceId: z.string(), date: dateStr }))
  .handler(async ({ data }) => {
    await requireStaff()
    const slots = await findSlots(getDb(), data.serviceId, data.date, { includePrivate: true, staffBooking: true })
    return [...new Set(slots.map((s) => s.startsAt))].map((startsAt) => ({ startsAt, minutes: utcToBogota(startsAt).minutes }))
  })

export const createPanelAppointment = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      serviceId: z.string(),
      startsAt: z.number().int(),
      clientId: z.string().optional(),
      newClient: z.object({ fullName: z.string().trim().min(3), phone: z.string().trim().min(10) }).optional(),
      note: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff()
    const db = getDb()
    const [svc] = await db.select().from(services).where(eq(services.id, data.serviceId)).limit(1)
    if (!svc) throw new Error('Servicio no encontrado')
    const { date } = utcToBogota(data.startsAt)
    const slot = (await findSlots(db, svc.id, date, { includePrivate: true, staffBooking: true })).find(
      (s) => s.startsAt === data.startsAt,
    )
    if (!slot) throw new Error('Ese horario no está libre')

    let clientId = data.clientId
    if (!clientId && data.newClient) {
      const phone = normalizePhone(data.newClient.phone)
      const [existing] = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1)
      clientId = existing?.id ?? crypto.randomUUID()
      if (!existing) {
        await db.insert(clients).values({ id: clientId, fullName: data.newClient.fullName, phone, source: 'panel' })
      }
    }
    if (!clientId) throw new Error('Elige o crea la clienta')
    const [client] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1)

    const id = crypto.randomUUID()
    await db.insert(appointments).values({
      id,
      code: appointmentCode(),
      clientId,
      serviceId: svc.id,
      staffId: slot.staffId,
      resourceId: slot.resourceId,
      startsAt: new Date(data.startsAt),
      endsAt: new Date(data.startsAt + (svc.durationMin + svc.bufferMin) * 60_000),
      status: 'confirmed',
      priceCop: svc.priceCop,
      channel: 'panel',
      internalNote: data.note || null,
    })
    await db.insert(reminders).values({
      kind: 'day_before',
      clientId,
      appointmentId: id,
      dueAt: new Date(data.startsAt - DAY_MS),
      message: `Hola ${client.fullName.split(' ')[0]}, te recordamos tu cita de ${svc.name} mañana, ${fmt.long(data.startsAt)} a las ${fmt.time(data.startsAt)}. ¡Te esperamos!`,
    })
    return { ok: true }
  })

