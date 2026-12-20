import { createServerFn } from '@tanstack/react-start'
import { and, eq, gte, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { appointments, businessHours, clients, expenses, payments, services } from '#/db/schema'
import { DAY_MS, addDays, bogotaToUtc, weekdayOf } from '#/lib/time'
import { requireStaff } from '../guard.server'

// Bogotá month key from a UTC ms column: 'YYYY-MM'.
const monthOf = (col: unknown) => sql<string>`strftime('%Y-%m', (${col} / 1000) - 18000, 'unixepoch')`

export const getStats = createServerFn({ method: 'GET' })
  .validator(z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const start = new Date(bogotaToUtc(data.from))
    const end = new Date(bogotaToUtc(data.to) + DAY_MS)
    const inRange = (col: typeof payments.paidAt | typeof expenses.paidAt | typeof appointments.startsAt) => and(gte(col, start), lt(col, end))

    const incomeByMonth = await db
      .select({ month: monthOf(payments.paidAt), total: sql<number>`sum(${payments.amountCop})` })
      .from(payments)
      .where(inRange(payments.paidAt))
      .groupBy(monthOf(payments.paidAt))
    const expenseByMonth = await db
      .select({ month: monthOf(expenses.paidAt), total: sql<number>`sum(${expenses.amountCop})` })
      .from(expenses)
      .where(inRange(expenses.paidAt))
      .groupBy(monthOf(expenses.paidAt))

    const byService = await db
      .select({ name: services.name, isPublic: services.isPublic, total: sql<number>`sum(${payments.amountCop})`, visits: sql<number>`count(distinct ${appointments.id})` })
      .from(payments)
      .innerJoin(appointments, eq(payments.appointmentId, appointments.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(inRange(payments.paidAt))
      .groupBy(services.id)
      .orderBy(sql`sum(${payments.amountCop}) desc`)

    const statusRows = await db
      .select({ status: appointments.status, n: sql<number>`count(*)`, minutes: sql<number>`sum((${appointments.endsAt} - ${appointments.startsAt}) / 60000)` })
      .from(appointments)
      .where(inRange(appointments.startsAt))
      .groupBy(appointments.status)
    const channelRows = await db
      .select({ channel: appointments.channel, n: sql<number>`count(*)` })
      .from(appointments)
      .where(inRange(appointments.startsAt))
      .groupBy(appointments.channel)

    const [newClients] = await db.select({ n: sql<number>`count(*)` }).from(clients).where(and(gte(clients.createdAt, start), lt(clients.createdAt, end)))
    const [served] = await db
      .select({
        total: sql<number>`count(distinct ${appointments.clientId})`,
        returning: sql<number>`count(distinct case when (select count(*) from appointments a2 where a2.client_id = ${appointments.clientId} and a2.status = 'completed' and a2.starts_at < ${appointments.startsAt}) > 0 then ${appointments.clientId} end)`,
      })
      .from(appointments)
      .where(and(inRange(appointments.startsAt), eq(appointments.status, 'completed')))

    const topClients = await db
      .select({ name: clients.fullName, total: sql<number>`sum(${payments.amountCop})` })
      .from(payments)
      .innerJoin(clients, eq(payments.clientId, clients.id))
      .where(inRange(payments.paidAt))
      .groupBy(clients.id)
      .orderBy(sql`sum(${payments.amountCop}) desc`)
      .limit(5)

    // Occupancy: booked minutes vs. open minutes (one chair) in the range.
    const hours = await db.select().from(businessHours)
    let openMinutes = 0
    for (let d = data.from; d <= data.to; d = addDays(d, 1)) {
      const h = hours.find((x) => x.weekday === weekdayOf(d))
      if (h && !h.isClosed) openMinutes += h.closesAt - h.opensAt
    }
    const booked = statusRows
      .filter((r) => r.status !== 'cancelled' && r.status !== 'no_show')
      .reduce((a, r) => a + Number(r.minutes ?? 0), 0)
    const total = statusRows.reduce((a, r) => a + Number(r.n), 0)
    const count = (s: string) => Number(statusRows.find((r) => r.status === s)?.n ?? 0)

    const months = [...new Set([...incomeByMonth, ...expenseByMonth].map((r) => r.month))].sort()
    return {
      months: months.map((m) => ({
        month: m,
        income: Number(incomeByMonth.find((r) => r.month === m)?.total ?? 0),
        expense: Number(expenseByMonth.find((r) => r.month === m)?.total ?? 0),
      })),
      byService: byService.map((s) => ({ ...s, total: Number(s.total), visits: Number(s.visits) })),
      appointments: { total, completed: count('completed'), cancelled: count('cancelled'), noShow: count('no_show') },
      channels: channelRows.map((c) => ({ channel: c.channel, n: Number(c.n) })),
      newClients: Number(newClients.n),
      servedClients: Number(served.total),
      returningClients: Number(served.returning),
      topClients: topClients.map((c) => ({ ...c, total: Number(c.total) })),
      occupancyPct: openMinutes ? Math.min(100, Math.round((booked / openMinutes) * 100)) : 0,
    }
  })
