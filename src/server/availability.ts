import { and, eq, gt, lt, notInArray } from 'drizzle-orm'
import type { getDb } from '#/db/client'
import {
  appointments,
  businessHours,
  resources,
  serviceStaff,
  services,
  settings,
  staff,
  timeOff,
} from '#/db/schema'
import { DAY_MS, bogotaToUtc, todayBogota, weekdayOf } from '#/lib/time'

type Db = ReturnType<typeof getDb>

export type BookingRules = {
  slotStepMin: number
  minNoticeHours: number
  maxDaysAhead: number
  allowClientReschedule: boolean
  rescheduleLimitHours: number
  requiresApproval: boolean
}

const defaultRules: BookingRules = {
  slotStepMin: 15,
  minNoticeHours: 3,
  maxDaysAhead: 60,
  allowClientReschedule: true,
  rescheduleLimitHours: 24,
  requiresApproval: false,
}

export async function getSetting<T>(db: Db, key: string, fallback: T): Promise<T> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
  return row ? ({ ...fallback, ...(row.value as object) } as T) : fallback
}

export const getBookingRules = (db: Db) => getSetting(db, 'booking', defaultRules)

const BLOCKING = ['cancelled', 'no_show'] as const

export type Slot = { startsAt: number; staffId: string; resourceId: string | null }

/**
 * Free start times for one service on one business date.
 * A slot is free when at least one professional who performs the service AND
 * (if the service uses a machine/bed) one resource of that kind are free for
 * the whole duration + cleaning buffer.
 */
export async function findSlots(
  db: Db,
  serviceId: string,
  date: string,
  opts: { ignoreAppointmentId?: string; now?: number; includePrivate?: boolean; staffBooking?: boolean } = {},
): Promise<Slot[]> {
  const now = opts.now ?? Date.now()
  const rules = await getBookingRules(db)

  const [service] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1)
  if (!service || !service.isActive || (!service.isPublic && !opts.includePrivate)) return []

  const dayStart = bogotaToUtc(date)
  // The panel can book any future time; the public site respects notice and window rules.
  if (!opts.staffBooking) {
    if (dayStart + DAY_MS < now) return []
    if (dayStart > bogotaToUtc(todayBogota(now)) + rules.maxDaysAhead * DAY_MS) return []
  }

  const [hours] = await db
    .select()
    .from(businessHours)
    .where(eq(businessHours.weekday, weekdayOf(date)))
    .limit(1)
  if (!hours || hours.isClosed) return []

  const staffRows = await db
    .select({ id: staff.id })
    .from(serviceStaff)
    .innerJoin(staff, eq(serviceStaff.staffId, staff.id))
    .where(and(eq(serviceStaff.serviceId, serviceId), eq(staff.isActive, true)))
  if (!staffRows.length) return []

  const resourceRows = service.resourceKind
    ? await db
        .select({ id: resources.id })
        .from(resources)
        .where(and(eq(resources.kind, service.resourceKind), eq(resources.isActive, true)))
    : []
  if (service.resourceKind && !resourceRows.length) return []

  const dayEnd = dayStart + DAY_MS
  const busy = await db
    .select({
      id: appointments.id,
      staffId: appointments.staffId,
      resourceId: appointments.resourceId,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
    })
    .from(appointments)
    .where(
      and(
        lt(appointments.startsAt, new Date(dayEnd)),
        gt(appointments.endsAt, new Date(dayStart)),
        notInArray(appointments.status, [...BLOCKING]),
      ),
    )
  const blocks = await db
    .select()
    .from(timeOff)
    .where(and(lt(timeOff.startsAt, new Date(dayEnd)), gt(timeOff.endsAt, new Date(dayStart))))

  const busyFor = (key: 'staffId' | 'resourceId', id: string) => [
    ...busy
      .filter((a) => a[key] === id && a.id !== opts.ignoreAppointmentId)
      .map((a) => [a.startsAt.getTime(), a.endsAt.getTime()] as const),
    ...blocks
      .filter((b) => b[key] === id || (b.staffId == null && b.resourceId == null))
      .map((b) => [b.startsAt.getTime(), b.endsAt.getTime()] as const),
  ]
  const isFree = (ranges: (readonly [number, number])[], s: number, e: number) =>
    ranges.every(([bs, be]) => e <= bs || s >= be)

  const staffBusy = staffRows.map((s) => ({ id: s.id, ranges: busyFor('staffId', s.id) }))
  const resBusy = resourceRows.map((r) => ({ id: r.id, ranges: busyFor('resourceId', r.id) }))

  const length = (service.durationMin + service.bufferMin) * 60_000
  const earliest = opts.staffBooking ? now : now + rules.minNoticeHours * 3_600_000
  const slots: Slot[] = []

  for (let m = hours.opensAt; m + service.durationMin <= hours.closesAt; m += rules.slotStepMin) {
    const start = bogotaToUtc(date, m)
    const end = start + length
    if (start < earliest) continue
    const person = staffBusy.find((s) => isFree(s.ranges, start, end))
    if (!person) continue
    const resource = service.resourceKind ? resBusy.find((r) => isFree(r.ranges, start, end)) : null
    if (service.resourceKind && !resource) continue
    slots.push({ startsAt: start, staffId: person.id, resourceId: resource?.id ?? null })
  }
  return slots
}

