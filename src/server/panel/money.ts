import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, gte, lt } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { clients, expenseCategories, expenses, paymentMethods, payments } from '#/db/schema'
import { DAY_MS, bogotaToUtc } from '#/lib/time'
import { requireStaff } from '../guard.server'

const range = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

/** Income, expenses and totals by payment method for a date range (owner only). */
export const getMoney = createServerFn({ method: 'GET' })
  .validator(range)
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const start = new Date(bogotaToUtc(data.from))
    const end = new Date(bogotaToUtc(data.to) + DAY_MS)
    const income = await db
      .select({
        id: payments.id,
        kind: payments.kind,
        amountCop: payments.amountCop,
        method: payments.method,
        paidAt: payments.paidAt,
        notes: payments.notes,
        clientName: clients.fullName,
      })
      .from(payments)
      .leftJoin(clients, eq(payments.clientId, clients.id))
      .where(and(gte(payments.paidAt, start), lt(payments.paidAt, end)))
      .orderBy(desc(payments.paidAt))
    const spent = await db
      .select({
        id: expenses.id,
        amountCop: expenses.amountCop,
        method: expenses.method,
        description: expenses.description,
        paidAt: expenses.paidAt,
        category: expenseCategories.name,
      })
      .from(expenses)
      .innerJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(gte(expenses.paidAt, start), lt(expenses.paidAt, end)))
      .orderBy(desc(expenses.paidAt))
    const categories = await db.select().from(expenseCategories)

    const byMethod = Object.fromEntries(paymentMethods.map((m) => [m, 0])) as Record<string, number>
    for (const p of income) byMethod[p.method] += p.amountCop
    for (const e of spent) byMethod[e.method] -= e.amountCop
    const totalIn = income.reduce((a, p) => a + p.amountCop, 0)
    const totalOut = spent.reduce((a, e) => a + e.amountCop, 0)
    return {
      income: income.map((p) => ({ ...p, paidAt: p.paidAt.getTime() })),
      expenses: spent.map((e) => ({ ...e, paidAt: e.paidAt.getTime() })),
      categories,
      byMethod,
      totalIn,
      totalOut,
      net: totalIn - totalOut,
    }
  })

export const addExpense = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      categoryId: z.string(),
      amountCop: z.number().int().positive().max(100_000_000),
      method: z.enum(paymentMethods),
      description: z.string().trim().min(2).max(200),
      supplier: z.string().trim().max(80).optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    await getDb()
      .insert(expenses)
      .values({
        categoryId: data.categoryId,
        amountCop: data.amountCop,
        method: data.method,
        description: data.description,
        supplier: data.supplier || null,
        paidAt: new Date(bogotaToUtc(data.date, 12 * 60)),
      })
    return { ok: true }
  })

export const addIncome = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      kind: z.enum(['product', 'course', 'gift_card', 'other']),
      amountCop: z.number().int().positive().max(100_000_000),
      method: z.enum(paymentMethods),
      notes: z.string().trim().min(2).max(200),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    await getDb()
      .insert(payments)
      .values({
        kind: data.kind,
        amountCop: data.amountCop,
        method: data.method,
        notes: data.notes,
        paidAt: new Date(bogotaToUtc(data.date, 12 * 60)),
      })
    return { ok: true }
  })
