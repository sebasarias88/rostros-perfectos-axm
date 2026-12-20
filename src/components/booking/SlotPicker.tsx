import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LoadingStatus, Skeleton } from '#/components/Skeleton'
import { addDays, fmt, minutesLabel } from '#/lib/time'
import { getDaySlots, getOpenDays } from '#/server/booking'

const WINDOW = 14

/**
 * Two-step picker: a strip of days (only days with free slots are enabled)
 * and the free start times for the chosen day.
 */
export function SlotPicker({
  serviceId,
  today,
  maxDaysAhead,
  value,
  onChange,
  ignoreToken,
}: {
  serviceId: string
  today: string
  maxDaysAhead: number
  value: number | null
  onChange: (startsAt: number | null) => void
  ignoreToken?: string
}) {
  const [from, setFrom] = useState(today)
  const [days, setDays] = useState<{ date: string; free: number }[] | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [slots, setSlots] = useState<{ startsAt: number; minutes: number }[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setDays(null)
    getOpenDays({ data: { serviceId, from, days: WINDOW } })
      .then((d) => {
        if (!alive) return
        setDays(d)
        setDate((cur) => (cur && d.some((x) => x.date === cur) ? cur : (d.find((x) => x.free > 0)?.date ?? null)))
      })
      .catch(() => alive && setError('No pudimos cargar la agenda. Revisa tu conexión.'))
    return () => {
      alive = false
    }
  }, [serviceId, from])

  useEffect(() => {
    if (!date) return
    let alive = true
    setSlots(null)
    getDaySlots({ data: { serviceId, date, ignoreToken } })
      .then((s) => alive && setSlots(s))
      .catch(() => alive && setError('No pudimos cargar los horarios.'))
    return () => {
      alive = false
    }
  }, [serviceId, date, ignoreToken])

  const canGoBack = from > today
  const canGoForward = addDays(from, WINDOW) <= addDays(today, maxDaysAhead)

  if (error) return <p className="rounded-2xl bg-cherry-soft p-5 text-cherry">{error}</p>

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="font-semibold">Elige el día</p>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Días anteriores"
            disabled={!canGoBack}
            onClick={() => setFrom(addDays(from, -WINDOW))}
            className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong disabled:opacity-30"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Días siguientes"
            disabled={!canGoForward}
            onClick={() => setFrom(addDays(from, WINDOW))}
            className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong disabled:opacity-30"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" aria-busy={!days}>
        {!days ? (
          <>
            <LoadingStatus label="Cargando días disponibles…" />
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-[76px] w-[64px] shrink-0 rounded-2xl" />
            ))}
          </>
        ) : (
          days.map((d) => {
            const active = d.date === date
            const disabled = d.free === 0
            return (
              <button
                key={d.date}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                aria-label={`${fmt.weekdayShort(d.date)} ${fmt.dayNumber(d.date)}${disabled ? ', sin cupos' : ''}`}
                onClick={() => {
                  setDate(d.date)
                  onChange(null)
                }}
                className={`flex h-[76px] w-[64px] shrink-0 flex-col items-center justify-center rounded-2xl border transition-colors ${
                  active
                    ? 'border-wine bg-wine text-white'
                    : disabled
                      ? 'border-line text-muted/50 line-through'
                      : 'border-line-strong bg-white hover:border-cherry'
                }`}
              >
                <span className="text-[11px] tracking-wider">{fmt.weekdayShort(d.date)}</span>
                <span className="text-[22px] font-semibold">{fmt.dayNumber(d.date)}</span>
              </button>
            )
          })
        )}
      </div>

      <p className="mb-4 mt-7 font-semibold">Elige la hora</p>
      <AnimatePresence mode="wait">
        <motion.div
          key={date ?? 'none'}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-3 gap-2 sm:grid-cols-4"
          aria-busy={!slots}
        >
          {!days ? null : !date ? (
            <p className="col-span-full text-wine-soft">No hay cupos en estos días. Prueba con los siguientes.</p>
          ) : !slots ? (
            <>
              <LoadingStatus label="Cargando horarios…" />
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-12 rounded-full" />
              ))}
            </>
          ) : slots.length === 0 ? (
            <p className="col-span-full text-wine-soft">Este día ya no tiene horarios libres.</p>
          ) : (
            slots.map((s) => {
              const active = s.startsAt === value
              return (
                <button
                  key={s.startsAt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange(s.startsAt)}
                  className={`h-12 rounded-full border text-[15px] transition-colors ${
                    active
                      ? 'border-cherry bg-cherry-soft font-semibold text-cherry'
                      : 'border-line-strong bg-white hover:border-cherry'
                  }`}
                >
                  {minutesLabel(s.minutes)}
                </button>
              )
            })
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
