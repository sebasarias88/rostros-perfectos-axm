/**
 * Time helpers for America/Bogota (UTC-5, no daylight saving).
 * Everything is stored as UTC milliseconds; "business dates" are YYYY-MM-DD in Bogotá.
 */
export const TZ = 'America/Bogota'
const OFFSET_MS = 5 * 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000

/** "2026-12-23" + 630 (10:30) → UTC ms */
export function bogotaToUtc(date: string, minutes = 0) {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d) + minutes * 60_000 + OFFSET_MS
}

/** UTC ms → { date: "YYYY-MM-DD", minutes, weekday } in Bogotá */
export function utcToBogota(ms: number) {
  const local = new Date(ms - OFFSET_MS)
  const date = local.toISOString().slice(0, 10)
  return {
    date,
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    weekday: local.getUTCDay(),
  }
}

export function todayBogota(now = Date.now()) {
  return utcToBogota(now).date
}

export function addDays(date: string, days: number) {
  return utcToBogota(bogotaToUtc(date) + days * DAY_MS).date
}

export function weekdayOf(date: string) {
  return utcToBogota(bogotaToUtc(date)).weekday
}

export function minutesLabel(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  const suffix = h >= 12 ? 'p. m.' : 'a. m.'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

const dayFmt = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, weekday: 'short' })
const longFmt = new Intl.DateTimeFormat('es-CO', {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const shortFmt = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

export const fmt = {
  weekdayShort: (date: string) => dayFmt.format(bogotaToUtc(date, 720)).replace('.', '').toUpperCase(),
  dayNumber: (date: string) => Number(date.slice(8, 10)),
  long: (ms: number) => {
    const t = longFmt.format(ms)
    return t.charAt(0).toUpperCase() + t.slice(1)
  },
  short: (ms: number) => shortFmt.format(ms),
  time: (ms: number) => timeFmt.format(ms),
}
