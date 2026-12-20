import { createServerFn } from '@tanstack/react-start'
import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { serviceCategories, services } from '#/db/schema'
import { requireStaff } from '../guard.server'

export const listServicesAdmin = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff()
  const db = getDb()
  const cats = await db.select().from(serviceCategories).orderBy(asc(serviceCategories.sortOrder))
  const list = await db.select().from(services).orderBy(asc(services.sortOrder))
  return { categories: cats, services: list.map((s) => ({ ...s, createdAt: s.createdAt.getTime() })) }
})

export const updateService = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string(),
      name: z.string().trim().min(2).max(80),
      shortDescription: z.string().trim().min(2).max(140),
      description: z.string().trim().max(1500).nullable(),
      durationMin: z.number().int().min(5).max(600),
      bufferMin: z.number().int().min(0).max(120),
      priceCop: z.number().int().min(0).max(50_000_000).nullable(),
      isPriceFrom: z.boolean(),
      depositCop: z.number().int().min(0).max(50_000_000),
      touchUpDays: z.number().int().min(1).max(730).nullable(),
      categoryId: z.string(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const { id, ...rest } = data
    // Saving from the panel means Natalia confirmed these values.
    await getDb().update(services).set({ ...rest, needsReview: false }).where(eq(services.id, id))
    return { ok: true }
  })

export const toggleService = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), field: z.enum(['isPublic', 'isActive', 'isNew']), value: z.boolean() }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    await getDb()
      .update(services)
      .set({ [data.field]: data.value })
      .where(eq(services.id, data.id))
    return { ok: true }
  })
