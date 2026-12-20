import { createServerFn } from '@tanstack/react-start'
import { hashPassword } from 'better-auth/crypto'
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import {
  account,
  appointments,
  expenseCategories,
  expenses,
  paymentMethods,
  payments,
  payouts,
  serviceStaff,
  services,
  staff,
  user,
} from '#/db/schema'
import { normalizePhone } from '#/lib/codes'
import { DAY_MS, bogotaToUtc } from '#/lib/time'
import { requireStaff } from '../guard.server'

export const getTeam = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff(['owner'])
  const db = getDb()
  const members = await db.select().from(staff).orderBy(asc(staff.name))
  const links = await db.select().from(serviceStaff)
  const svc = await db
    .select({ id: services.id, name: services.name, isPublic: services.isPublic })
    .from(services)
    .where(eq(services.isActive, true))
    .orderBy(asc(services.sortOrder))
  const logins = await db.select({ id: user.id, email: user.email }).from(user)
  return {
    members: members.map((m) => ({
      ...m,
      createdAt: m.createdAt.getTime(),
      serviceIds: links.filter((l) => l.staffId === m.id).map((l) => l.serviceId),
      loginEmail: logins.find((u) => u.id === m.userId)?.email ?? null,
    })),
    services: svc,
  }
})

export const saveMember = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(80),
      role: z.enum(['owner', 'reception', 'professional']),
      phone: z.string().trim().max(20).optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      commissionPct: z.number().int().min(0).max(100),
      isActive: z.boolean(),
      serviceIds: z.array(z.string()).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const me = await requireStaff(['owner'])
    const db = getDb()
    const { id, serviceIds, ...values } = data
    const phone = values.phone ? normalizePhone(values.phone) : null
    let memberId = id
    if (id) {
      // The owner can never demote or deactivate herself by accident.
      if (id === me.staffId && (values.role !== 'owner' || !values.isActive))
        throw new Error('No puedes quitarte el rol de dueña ni desactivarte')
      await db.update(staff).set({ ...values, phone }).where(eq(staff.id, id))
    } else {
      memberId = crypto.randomUUID()
      await db.insert(staff).values({ id: memberId, ...values, phone })
    }
    await db.delete(serviceStaff).where(eq(serviceStaff.staffId, memberId!))
    if (serviceIds.length) {
      await db.insert(serviceStaff).values(serviceIds.map((serviceId) => ({ serviceId, staffId: memberId! })))
    }
    return { id: memberId }
  })

/** Gives a team member her own login (owner only). */
export const createMemberLogin = createServerFn({ method: 'POST' })
  .validator(z.object({ staffId: z.string(), email: z.string().trim().toLowerCase().email(), password: z.string().min(10).max(128) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const [member] = await db.select().from(staff).where(eq(staff.id, data.staffId)).limit(1)
    if (!member) throw new Error('Persona no encontrada')
    if (member.userId) throw new Error('Esta persona ya tiene acceso')
    const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.email, data.email)).limit(1)
    if (taken) throw new Error('Ese correo ya tiene una cuenta')
    const now = new Date()
    const userId = crypto.randomUUID()
    await db.insert(user).values({ id: userId, name: member.name, email: data.email, emailVerified: true, createdAt: now, updatedAt: now })
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: await hashPassword(data.password),
      createdAt: now,
      updatedAt: now,
    })
    await db.update(staff).set({ userId }).where(eq(staff.id, member.id))
    return { ok: true }
  })

const range = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })

/** Commission = % of what was actually paid for each completed visit the person performed. */
export const getCommissions = createServerFn({ method: 'GET' })
  .validator(range)
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const start = new Date(bogotaToUtc(data.from))
    const end = new Date(bogotaToUtc(data.to) + DAY_MS)
    const members = await db.select().from(staff).where(eq(staff.isActive, true))
    const visits = await db
      .select({ id: appointments.id, staffId: appointments.staffId })
      .from(appointments)
      .where(and(eq(appointments.status, 'completed'), gte(appointments.startsAt, start), lt(appointments.startsAt, end)))
    const ids = visits.map((v) => v.id)
    const paid = ids.length
      ? await db
          .select({ appointmentId: payments.appointmentId, amountCop: payments.amountCop })
          .from(payments)
          .where(inArray(payments.appointmentId, ids))
      : []
    const done = await db
      .select()
      .from(payouts)
      .where(and(gte(payouts.periodStart, start), lt(payouts.periodEnd, new Date(end.getTime() + 1))))
    return members
      .filter((m) => m.role !== 'owner' || m.commissionPct > 0)
      .map((m) => {
        const mine = visits.filter((v) => v.staffId === m.id)
        const base = paid.filter((p) => mine.some((v) => v.id === p.appointmentId)).reduce((a, p) => a + p.amountCop, 0)
        const already = done.filter((p) => p.staffId === m.id).reduce((a, p) => a + p.amountCop, 0)
        const owed = Math.round((base * m.commissionPct) / 100)
        return { staffId: m.id, name: m.name, pct: m.commissionPct, visits: mine.length, base, owed, paidOut: already, pending: Math.max(0, owed - already) }
      })
  })

export const payCommission = createServerFn({ method: 'POST' })
  .validator(range.extend({ staffId: z.string(), amountCop: z.number().int().positive().max(50_000_000), method: z.enum(paymentMethods) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const [member] = await db.select().from(staff).where(eq(staff.id, data.staffId)).limit(1)
    if (!member) throw new Error('Persona no encontrada')
    const periodStart = new Date(bogotaToUtc(data.from))
    const periodEnd = new Date(bogotaToUtc(data.to) + DAY_MS - 1)
    await db.insert(payouts).values({ staffId: member.id, periodStart, periodEnd, amountCop: data.amountCop, paidAt: new Date() })
    // The payout is also an expense, so the cash report stays truthful.
    const [cat] = await db.select().from(expenseCategories).where(eq(expenseCategories.name, 'Comisiones')).limit(1)
    if (cat) {
      await db.insert(expenses).values({
        categoryId: cat.id,
        amountCop: data.amountCop,
        method: data.method,
        description: `Comisión ${member.name} (${data.from} a ${data.to})`,
        paidAt: new Date(),
      })
    }
    return { ok: true }
  })
