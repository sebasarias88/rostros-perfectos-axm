import { createServerFn } from '@tanstack/react-start'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { appointments, clients, reminders, serviceCategories, services } from '#/db/schema'
import { appointmentCode, normalizePhone } from '#/lib/codes'
import { addDays, fmt, todayBogota, utcToBogota } from '#/lib/time'
import { site } from '#/lib/site'
import { findSlots, getBookingRules, getSetting } from './availability'

export type DepositSettings = {
  enabled: boolean
  mode: 'manual_proof' | 'online'
  defaultPct: number
  accounts: { method: string; holder: string; number: string }[]
  policy: string
}
const defaultDeposit: DepositSettings = {
  enabled: false,
  mode: 'manual_proof',
  defaultPct: 0,
  accounts: [],
  policy: '',
}

/** Everything the booking page needs up front. */
export const getBookingSetup = createServerFn({ method: 'GET' }).handler(async () => {
  const db = getDb()
  const list = await db
    .select({
      id: services.id,
      slug: services.slug,
      name: services.name,
      shortDescription: services.shortDescription,
      durationMin: services.durationMin,
      priceCop: services.priceCop,
      isPriceFrom: services.isPriceFrom,
      depositCop: services.depositCop,
      categoryName: serviceCategories.name,
    })
    .from(services)
    .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
    .where(and(eq(services.isPublic, true), eq(services.isActive, true)))
    .orderBy(serviceCategories.sortOrder, services.sortOrder)
  const deposit = await getSetting(db, 'deposit', defaultDeposit)
  const rules = await getBookingRules(db)
  return { services: list, deposit, maxDaysAhead: rules.maxDaysAhead, today: todayBogota() }
})

/** Days in a window that still have at least one free slot. */
export const getOpenDays = createServerFn({ method: 'GET' })
  .validator(z.object({ serviceId: z.string(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), days: z.number().int().min(1).max(21) }))
  .handler(async ({ data }) => {
    const db = getDb()
    const out: { date: string; free: number }[] = []
    for (let i = 0; i < data.days; i++) {
      const date = addDays(data.from, i)
      const slots = await findSlots(db, data.serviceId, date)
      out.push({ date, free: slots.length })
    }
    return out
  })

export const getDaySlots = createServerFn({ method: 'GET' })
  .validator(z.object({ serviceId: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ignoreToken: z.string().optional() }))
  .handler(async ({ data }) => {
    const db = getDb()
    let ignoreAppointmentId: string | undefined
    if (data.ignoreToken) {
      const [a] = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(eq(appointments.manageToken, data.ignoreToken))
        .limit(1)
      ignoreAppointmentId = a?.id
    }
    const slots = await findSlots(db, data.serviceId, data.date, { ignoreAppointmentId })
    // Several people/resources can share a start time: expose unique times only.
    return [...new Set(slots.map((s) => s.startsAt))].map((startsAt) => ({
      startsAt,
      minutes: utcToBogota(startsAt).minutes,
    }))
  })

const bookingInput = z.object({
  serviceId: z.string(),
  startsAt: z.number().int(),
  fullName: z.string().trim().min(3, 'Escribe tu nombre completo').max(80),
  phone: z.string().trim().min(10, 'Escribe un celular válido').max(20),
  email: z.union([z.literal(''), z.string().trim().email('Correo no válido')]),
  note: z.string().trim().max(500),
  acceptsPolicy: z.literal(true),
  // Honeypot: real people never fill it.
  website: z.string().max(0).optional(),
})

export const createBooking = createServerFn({ method: 'POST' })
  .validator(bookingInput)
  .handler(async ({ data }) => {
    const db = getDb()
    const [service] = await db.select().from(services).where(eq(services.id, data.serviceId)).limit(1)
    if (!service || !service.isPublic || !service.isActive) throw new Error('Servicio no disponible')

    // Re-check on the server: the slot may have been taken a second ago.
    const { date } = utcToBogota(data.startsAt)
    const slot = (await findSlots(db, service.id, date)).find((s) => s.startsAt === data.startsAt)
    if (!slot) throw new Error('Ese horario acaba de ocuparse. Elige otro, por favor.')

    const phone = normalizePhone(data.phone)
    const [existing] = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1)
    let clientId = existing?.id
    if (!clientId) {
      clientId = crypto.randomUUID()
      await db.insert(clients).values({
        id: clientId,
        fullName: data.fullName,
        phone,
        email: data.email || null,
        source: 'web',
      })
    }

    const rules = await getBookingRules(db)
    const deposit = await getSetting(db, 'deposit', defaultDeposit)
    const depositCop = deposit.enabled
      ? service.depositCop || Math.round(((service.priceCop ?? 0) * deposit.defaultPct) / 100 / 1000) * 1000
      : 0

    const id = crypto.randomUUID()
    const code = appointmentCode()
    const startsAt = new Date(data.startsAt)
    const endsAt = new Date(data.startsAt + (service.durationMin + service.bufferMin) * 60_000)
    const [created] = await db
      .insert(appointments)
      .values({
        id,
        code,
        clientId,
        serviceId: service.id,
        staffId: slot.staffId,
        resourceId: slot.resourceId,
        startsAt,
        endsAt,
        status: rules.requiresApproval || depositCop > 0 ? 'pending' : 'confirmed',
        priceCop: service.priceCop,
        depositCop,
        depositStatus: depositCop > 0 ? 'awaiting_proof' : 'none',
        channel: 'web',
        clientNote: data.note || null,
      })
      .returning({ manageToken: appointments.manageToken })

    const when = `${fmt.long(data.startsAt)} a las ${fmt.time(data.startsAt)}`
    const first = data.fullName.split(' ')[0]
    await db.insert(reminders).values([
      {
        kind: 'confirmation',
        clientId,
        appointmentId: id,
        dueAt: new Date(),
        message: `Hola ${first}, tu cita de ${service.name} quedó agendada para el ${when} en ${site.name} (${site.address.street}). Código ${code}.`,
      },
      {
        kind: 'day_before',
        clientId,
        appointmentId: id,
        dueAt: new Date(data.startsAt - 24 * 3_600_000),
        message: `Hola ${first}, te recordamos tu cita de ${service.name} mañana, ${when}. ¡Te esperamos!`,
      },
    ])

    return { code, manageToken: created.manageToken }
  })

/* ─────────── Client self-service: view, reschedule, cancel ─────────── */

async function loadByToken(token: string) {
  const db = getDb()
  const [row] = await db
    .select({
      id: appointments.id,
      code: appointments.code,
      status: appointments.status,
      startsAt: appointments.startsAt,
      depositCop: appointments.depositCop,
      depositStatus: appointments.depositStatus,
      priceCop: appointments.priceCop,
      serviceId: services.id,
      serviceName: services.name,
      durationMin: services.durationMin,
      bufferMin: services.bufferMin,
      clientName: clients.fullName,
    })
    .from(appointments)
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .innerJoin(clients, eq(appointments.clientId, clients.id))
    .where(eq(appointments.manageToken, token))
    .limit(1)
  return { db, row }
}

const tokenInput = z.object({ token: z.string().regex(/^[a-f0-9]{32}$/) })

export const getAppointmentByToken = createServerFn({ method: 'GET' })
  .validator(tokenInput)
  .handler(async ({ data }) => {
    const { db, row } = await loadByToken(data.token)
    if (!row) return null
    const rules = await getBookingRules(db)
    const deposit = await getSetting(db, 'deposit', defaultDeposit)
    const hoursLeft = (row.startsAt.getTime() - Date.now()) / 3_600_000
    const active = row.status === 'pending' || row.status === 'confirmed'
    return {
      ...row,
      startsAt: row.startsAt.getTime(),
      canChange: active && rules.allowClientReschedule && hoursLeft >= rules.rescheduleLimitHours,
      limitHours: rules.rescheduleLimitHours,
      deposit,
    }
  })

export const cancelByToken = createServerFn({ method: 'POST' })
  .validator(tokenInput.extend({ reason: z.string().trim().max(300) }))
  .handler(async ({ data }) => {
    const { db, row } = await loadByToken(data.token)
    if (!row) throw new Error('Cita no encontrada')
    const rules = await getBookingRules(db)
    if ((row.startsAt.getTime() - Date.now()) / 3_600_000 < rules.rescheduleLimitHours)
      throw new Error(`Solo se puede cancelar con ${rules.rescheduleLimitHours} horas de anticipación.`)
    await db
      .update(appointments)
      .set({ status: 'cancelled', cancelledReason: data.reason || 'Cancelada por la clienta' })
      .where(eq(appointments.id, row.id))
    await db
      .update(reminders)
      .set({ status: 'skipped' })
      .where(and(eq(reminders.appointmentId, row.id), eq(reminders.status, 'pending')))
    return { ok: true }
  })

export const rescheduleByToken = createServerFn({ method: 'POST' })
  .validator(tokenInput.extend({ startsAt: z.number().int() }))
  .handler(async ({ data }) => {
    const { db, row } = await loadByToken(data.token)
    if (!row) throw new Error('Cita no encontrada')
    const rules = await getBookingRules(db)
    if ((row.startsAt.getTime() - Date.now()) / 3_600_000 < rules.rescheduleLimitHours)
      throw new Error(`Solo se puede reprogramar con ${rules.rescheduleLimitHours} horas de anticipación.`)
    const { date } = utcToBogota(data.startsAt)
    const slot = (await findSlots(db, row.serviceId, date, { ignoreAppointmentId: row.id })).find(
      (s) => s.startsAt === data.startsAt,
    )
    if (!slot) throw new Error('Ese horario ya no está libre. Elige otro, por favor.')
    await db
      .update(appointments)
      .set({
        startsAt: new Date(data.startsAt),
        endsAt: new Date(data.startsAt + (row.durationMin + row.bufferMin) * 60_000),
        staffId: slot.staffId,
        resourceId: slot.resourceId,
      })
      .where(eq(appointments.id, row.id))
    await db
      .update(reminders)
      .set({ dueAt: new Date(data.startsAt - 24 * 3_600_000) })
      .where(
        and(eq(reminders.appointmentId, row.id), eq(reminders.kind, 'day_before'), eq(reminders.status, 'pending')),
      )
    return { ok: true }
  })
