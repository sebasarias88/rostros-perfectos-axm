import { createServerFn } from '@tanstack/react-start'
import { and, count, eq, gte, lt, lte, notInArray, sum } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments, clients, expenses, payments, products, reminders, services } from '#/db/schema'
import { DAY_MS, bogotaToUtc, todayBogota } from '#/lib/time'
import { requireStaff } from '../guard.server'

export const getDashboard = createServerFn({ method: 'GET' }).handler(async () => {
  const me = await requireStaff()
  const db = getDb()
  const today = todayBogota()
  const dayStart = new Date(bogotaToUtc(today))
  const dayEnd = new Date(bogotaToUtc(today) + DAY_MS)
  const monthStart = new Date(bogotaToUtc(`${today.slice(0, 7)}-01`))
  const live = notInArray(appointments.status, ['cancelled', 'no_show'])

  const [todayAppts, pending, toVerify, lowStock, dueReminders, incomeToday, incomeMonth, expenseMonth, newClients] =
    await Promise.all([
      db
        .select({
          id: appointments.id,
          startsAt: appointments.startsAt,
          status: appointments.status,
          clientName: clients.fullName,
          serviceName: services.name,
        })
        .from(appointments)
        .innerJoin(clients, eq(appointments.clientId, clients.id))
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .where(and(gte(appointments.startsAt, dayStart), lt(appointments.startsAt, dayEnd), live))
        .orderBy(appointments.startsAt),
      db.select({ n: count() }).from(appointments).where(and(eq(appointments.status, 'pending'), gte(appointments.startsAt, dayStart))),
      db.select({ n: count() }).from(appointments).where(eq(appointments.depositStatus, 'to_verify')),
      db
        .select({ id: products.id, name: products.name, stockQty: products.stockQty, minQty: products.minQty })
        .from(products)
        .where(and(eq(products.isActive, true), lte(products.stockQty, products.minQty))),
      db.select({ n: count() }).from(reminders).where(and(eq(reminders.status, 'pending'), lte(reminders.dueAt, dayEnd))),
      db.select({ total: sum(payments.amountCop) }).from(payments).where(and(gte(payments.paidAt, dayStart), lt(payments.paidAt, dayEnd))),
      db.select({ total: sum(payments.amountCop) }).from(payments).where(gte(payments.paidAt, monthStart)),
      db.select({ total: sum(expenses.amountCop) }).from(expenses).where(gte(expenses.paidAt, monthStart)),
      db.select({ n: count() }).from(clients).where(gte(clients.createdAt, monthStart)),
    ])

  const money = me.role === 'owner'
  return {
    name: me.name.split(' ')[0],
    today,
    todayAppointments: todayAppts.map((a) => ({ ...a, startsAt: a.startsAt.getTime() })),
    pendingCount: pending[0].n,
    depositsToVerify: toVerify[0].n,
    lowStock,
    dueReminders: dueReminders[0].n,
    newClientsMonth: newClients[0].n,
    // Money is only visible to the owner.
    incomeToday: money ? Number(incomeToday[0].total ?? 0) : null,
    incomeMonth: money ? Number(incomeMonth[0].total ?? 0) : null,
    expenseMonth: money ? Number(expenseMonth[0].total ?? 0) : null,
  }
})

