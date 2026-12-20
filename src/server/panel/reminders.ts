import { createServerFn } from '@tanstack/react-start'
import { and, asc, eq, lte } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { clients, reminders } from '#/db/schema'
import { DAY_MS } from '#/lib/time'
import { requireStaff } from '../guard.server'

/** Reminders due today (or overdue) and tomorrow. Natalia sends each from her WhatsApp. */
export const listDueReminders = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff()
  const rows = await getDb()
    .select({
      id: reminders.id,
      kind: reminders.kind,
      dueAt: reminders.dueAt,
      message: reminders.message,
      clientName: clients.fullName,
      phone: clients.phone,
    })
    .from(reminders)
    .innerJoin(clients, eq(reminders.clientId, clients.id))
    .where(and(eq(reminders.status, 'pending'), lte(reminders.dueAt, new Date(Date.now() + DAY_MS))))
    .orderBy(asc(reminders.dueAt))
    .limit(200)
  return rows.map((r) => ({ ...r, dueAt: r.dueAt.getTime() }))
})

export const markReminder = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), status: z.enum(['sent', 'skipped']) }))
  .handler(async ({ data }) => {
    await requireStaff()
    await getDb()
      .update(reminders)
      .set({ status: data.status, sentAt: data.status === 'sent' ? new Date() : null })
      .where(eq(reminders.id, data.id))
    return { ok: true }
  })
