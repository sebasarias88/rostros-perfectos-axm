import { createServerFn } from '@tanstack/react-start'
import { count, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { account, staff, user } from '#/db/schema'
import { hashPassword } from 'better-auth/crypto'
import { requireStaff } from './guard.server'

export const getPanelUser = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    return await requireStaff()
  } catch {
    return null
  }
})

export const needsSetup = createServerFn({ method: 'GET' }).handler(async () => {
  const [row] = await getDb().select({ n: count() }).from(user)
  return row.n === 0
})

/**
 * First-run only: creates Natalia's login and links it to her staff record.
 * Refuses to run once any user exists.
 */
export const createOwner = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().trim().min(3).max(80),
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(10, 'Mínimo 10 caracteres').max(128),
    }),
  )
  .handler(async ({ data }) => {
    const db = getDb()
    const [row] = await db.select({ n: count() }).from(user)
    if (row.n > 0) throw new Error('El panel ya tiene una cuenta creada.')
    const now = new Date()
    const userId = crypto.randomUUID()
    await db.insert(user).values({
      id: userId,
      name: data.name,
      email: data.email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })
    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: await hashPassword(data.password),
      createdAt: now,
      updatedAt: now,
    })
    const created = { id: userId }
    const [owner] = await db.select().from(staff).where(eq(staff.role, 'owner')).limit(1)
    if (owner) await db.update(staff).set({ userId: created.id }).where(eq(staff.id, owner.id))
    else await db.insert(staff).values({ name: data.name, role: 'owner', userId: created.id })
    return { ok: true }
  })
