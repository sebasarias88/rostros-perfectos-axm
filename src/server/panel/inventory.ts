import { createServerFn } from '@tanstack/react-start'
import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { products, stockMovements } from '#/db/schema'
import { requireStaff } from '../guard.server'

export const listProducts = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff()
  return getDb().select().from(products).where(eq(products.isActive, true)).orderBy(asc(products.name))
})

export const saveProduct = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(80),
      unit: z.string().trim().min(1).max(20),
      minQty: z.number().int().min(0).max(100000),
      unitCostCop: z.number().int().min(0).max(50_000_000),
      supplier: z.string().trim().max(80).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const { id, ...values } = data
    if (id) await db.update(products).set({ ...values, needsReview: false }).where(eq(products.id, id))
    else await db.insert(products).values(values)
    return { ok: true }
  })

export const adjustStock = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      productId: z.string(),
      qtyDelta: z.number().int().min(-100000).max(100000).refine((n) => n !== 0),
      reason: z.enum(['purchase', 'adjustment', 'expired', 'sale']),
      notes: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    const db = getDb()
    const [p] = await db.select().from(products).where(eq(products.id, data.productId)).limit(1)
    if (!p) throw new Error('Producto no encontrado')
    await db.update(products).set({ stockQty: p.stockQty + data.qtyDelta }).where(eq(products.id, p.id))
    await db.insert(stockMovements).values({
      productId: p.id,
      qtyDelta: data.qtyDelta,
      reason: data.reason,
      notes: data.notes || null,
    })
    return { ok: true }
  })
