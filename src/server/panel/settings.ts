import { createServerFn } from '@tanstack/react-start'
import { asc } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { businessHours, settings } from '#/db/schema'
import { getSetting } from '../availability'
import type { DepositSettings } from '../booking'
import { requireStaff } from '../guard.server'

export const getSettings = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff(['owner'])
  const db = getDb()
  const hours = await db.select().from(businessHours).orderBy(asc(businessHours.weekday))
  const deposit = await getSetting<DepositSettings>(db, 'deposit', {
    enabled: false,
    mode: 'manual_proof',
    defaultPct: 0,
    accounts: [],
    policy: '',
  })
  return { hours, deposit }
})

export const saveHours = createServerFn({ method: 'POST' })
  .validator(
    z.array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        opensAt: z.number().int().min(0).max(1440),
        closesAt: z.number().int().min(0).max(1440),
        isClosed: z.boolean(),
      }),
    ),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    for (const h of data) {
      if (!h.isClosed && h.closesAt <= h.opensAt) throw new Error('La hora de cierre debe ser después de la apertura')
      await db
        .insert(businessHours)
        .values(h)
        .onConflictDoUpdate({ target: businessHours.weekday, set: h })
    }
    return { ok: true }
  })

export const saveDeposit = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      enabled: z.boolean(),
      defaultPct: z.number().int().min(0).max(100),
      policy: z.string().trim().max(500),
      accounts: z
        .array(z.object({ method: z.string().min(2).max(30), holder: z.string().min(2).max(80), number: z.string().min(4).max(40) }))
        .max(4),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const value = { ...data, mode: 'manual_proof' }
    await db
      .insert(settings)
      .values({ key: 'deposit', value })
      .onConflictDoUpdate({ target: settings.key, set: { value } })
    return { ok: true }
  })

