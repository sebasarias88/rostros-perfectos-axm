import { and, eq, gte, isNotNull, like, lt } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { clients, reminders } from '#/db/schema'
import { site } from '#/lib/site'
import { DAY_MS, bogotaToUtc, todayBogota } from '#/lib/time'
import { getSetting } from './availability'

/**
 * Runs every morning (cron in wrangler.jsonc). Creates birthday and win-back
 * reminders; the panel lists them for Natalia to send from her WhatsApp.
 */
export async function runDailyJobs(now = Date.now()) {
  const db = getDb()
  const today = todayBogota(now)
  const rules = await getSetting(db, 'reminders', { winBackDays: 90, birthdayEnabled: true })
  const dueAt = new Date(bogotaToUtc(today, 9 * 60))

  if (rules.birthdayEnabled) {
    const birthdays = await db
      .select()
      .from(clients)
      .where(like(clients.birthday, `%-${today.slice(5)}`))
    for (const c of birthdays) {
      const [already] = await db
        .select({ id: reminders.id })
        .from(reminders)
        .where(and(eq(reminders.clientId, c.id), eq(reminders.kind, 'birthday'), gte(reminders.createdAt, new Date(now - 300 * DAY_MS))))
        .limit(1)
      if (already) continue
      await db.insert(reminders).values({
        kind: 'birthday',
        clientId: c.id,
        dueAt,
        message: `¡Feliz cumpleaños, ${c.fullName.split(' ')[0]}! 🎉 En ${site.name} te queremos consentir: escríbenos para tu regalo de cumpleaños.`,
      })
    }
  }

  const cutoff = new Date(now - rules.winBackDays * DAY_MS)
  const dormant = await db
    .select()
    .from(clients)
    .where(and(isNotNull(clients.lastVisitAt), lt(clients.lastVisitAt, cutoff), eq(clients.acceptsMarketing, true)))
    .limit(50)
  for (const c of dormant) {
    const [recent] = await db
      .select({ id: reminders.id })
      .from(reminders)
      .where(and(eq(reminders.clientId, c.id), eq(reminders.kind, 'win_back'), gte(reminders.createdAt, cutoff)))
      .limit(1)
    if (recent) continue
    await db.insert(reminders).values({
      kind: 'win_back',
      clientId: c.id,
      dueAt,
      message: `Hola ${c.fullName.split(' ')[0]}, te extrañamos en ${site.name}. ¿Agendamos tu próxima cita? Tenemos horarios esta semana.`,
    })
  }
}
