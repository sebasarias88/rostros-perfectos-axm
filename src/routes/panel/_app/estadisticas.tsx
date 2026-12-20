import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Skeleton } from '#/components/Skeleton'
import { Badge } from '#/components/ui/Badge'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { Select } from '#/components/ui/Select'
import { formatCop } from '#/lib/format'
import { todayBogota } from '#/lib/time'
import { getStats } from '#/server/panel/stats'

export const Route = createFileRoute('/panel/_app/estadisticas')({
  head: () => ({ meta: [{ title: 'Estadísticas · Panel' }] }),
  component: StatsPage,
})

type Stats = Awaited<ReturnType<typeof getStats>>

const ranges = [
  { value: 'month', label: 'Este mes' },
  { value: '3m', label: 'Últimos 3 meses' },
  { value: '6m', label: 'Últimos 6 meses' },
  { value: 'year', label: 'Este año' },
]
const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const channelLabels: Record<string, string> = { web: 'Reserva en la web', panel: 'Agendada en el panel', whatsapp: 'WhatsApp', walk_in: 'Llegó sin cita' }

function rangeOf(key: string, today = todayBogota()) {
  const [y, m] = today.split('-').map(Number)
  const first = (yy: number, mm: number) => {
    while (mm < 1) {
      mm += 12
      yy -= 1
    }
    return `${yy}-${String(mm).padStart(2, '0')}-01`
  }
  if (key === 'year') return { from: `${y}-01-01`, to: today }
  if (key === '3m') return { from: first(y, m - 2), to: today }
  if (key === '6m') return { from: first(y, m - 5), to: today }
  return { from: first(y, m), to: today }
}

function StatsPage() {
  const [range, setRange] = useState('3m')
  const r = rangeOf(range)
  const q = useQuery({ queryKey: ['stats', r], queryFn: () => getStats({ data: r }) })
  return (
    <>
      <PageHeader
        title="Estadísticas"
        subtitle="Cómo va el negocio: dinero, servicios, clientas y agenda"
        actions={
          <div className="w-56">
            <Select label="Periodo" value={range} onChange={setRange} options={ranges} />
          </div>
        }
      />
      {q.isPending ? (
        <StatsSkeleton />
      ) : q.isError ? (
        <p role="alert" className="text-cherry">
          No se pudieron cargar las estadísticas.
        </p>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={range} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <StatsBody s={q.data} days={Math.round((Date.parse(r.to) - Date.parse(r.from)) / 864e5) + 1} />
          </motion.div>
        </AnimatePresence>
      )}
    </>
  )
}

function StatsSkeleton() {
  return (
    <div aria-busy className="grid gap-4">
      <span role="status" className="sr-only">
        Cargando…
      </span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-[22px]" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-[22px]" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-[22px]" />
        <Skeleton className="h-64 rounded-[22px]" />
      </div>
    </div>
  )
}

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="!p-5">
      <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-2 font-display text-[28px] leading-none">{value}</p>
      {note && <p className="mt-2 text-[13px] text-wine-soft">{note}</p>}
    </Card>
  )
}

function StatsBody({ s, days }: { s: Stats; days: number }) {
  const income = s.months.reduce((a, m) => a + m.income, 0)
  const expense = s.months.reduce((a, m) => a + m.expense, 0)
  const profit = income - expense
  const ap = s.appointments
  const lost = ap.cancelled + ap.noShow
  if (!ap.total && !income && !expense) {
    return <EmptyState title="Todavía no hay movimientos" text="Cuando haya citas y cobros en este periodo, aquí verás cómo va el negocio." />
  }
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Ingresos" value={formatCop(income)} note={`Promedio ${formatCop(Math.round(income / Math.max(1, days)))} por día`} />
        <Metric label="Utilidad" value={formatCop(profit)} note={income ? `${Math.round((profit / income) * 100)}% de lo que entra` : undefined} />
        <Metric label="Ocupación" value={`${s.occupancyPct}%`} note="Tiempo agendado vs. horario abierto" />
        <Metric label="Citas perdidas" value={String(lost)} note={ap.total ? `${Math.round((lost / ap.total) * 100)}% canceladas o no asistió` : undefined} />
      </div>

      <Card>
        <h2 className="mb-1 font-display text-[22px]">Ingresos y gastos por mes</h2>
        <p className="mb-5 flex flex-wrap gap-4 text-[14px] text-wine-soft">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm bg-cherry" /> Ingresos
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm bg-wine/25" /> Gastos
          </span>
        </p>
        <MonthBars months={s.months} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-display text-[22px]">Servicios que más dejan</h2>
          {s.byService.length === 0 ? (
            <p className="text-wine-soft">Sin cobros de servicios en este periodo.</p>
          ) : (
            <ol className="grid gap-3">
              {s.byService.slice(0, 8).map((x) => (
                <li key={x.name}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="min-w-0 truncate font-semibold">
                      {x.name} {!x.isPublic && <Badge>Interno</Badge>}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatCop(x.total)}</span>
                  </div>
                  <Bar pct={(x.total / s.byService[0].total) * 100} />
                  <p className="mt-1 text-[13px] text-muted">{x.visits} {x.visits === 1 ? 'cita' : 'citas'}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="grid content-start gap-6">
          <div>
            <h2 className="mb-4 font-display text-[22px]">Clientas</h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              <Mini label="Atendidas" value={s.servedClients} />
              <Mini label="Volvieron" value={s.returningClients} />
              <Mini label="Nuevas" value={s.newClients} />
            </div>
            {s.servedClients > 0 && (
              <p className="mt-3 text-[14px] text-wine-soft">
                {Math.round((s.returningClients / s.servedClients) * 100)}% de las clientas atendidas ya habían venido antes.
              </p>
            )}
          </div>
          {s.topClients.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Las que más invierten</h3>
              <ol className="divide-y divide-line">
                {s.topClients.map((c, i) => (
                  <li key={c.name + i} className="flex justify-between gap-3 py-2 text-[15px]">
                    <span className="min-w-0 truncate">
                      {i + 1}. {c.name}
                    </span>
                    <span className="tabular-nums">{formatCop(c.total)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {s.channels.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">De dónde llegan las citas</h3>
              <ul className="grid gap-2">
                {s.channels.map((c) => (
                  <li key={c.channel}>
                    <div className="mb-1 flex justify-between text-[14px]">
                      <span>{channelLabels[c.channel] ?? c.channel}</span>
                      <span className="tabular-nums">{c.n}</span>
                    </div>
                    <Bar pct={(c.n / Math.max(1, ap.total)) * 100} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[16px] bg-cherry-soft px-2 py-3">
      <p className="font-display text-[26px] leading-none">{value}</p>
      <p className="mt-1 text-[13px] text-wine-soft">{label}</p>
    </div>
  )
}

function Bar({ pct, tone = 'bg-cherry' }: { pct: number; tone?: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-line">
      <motion.div className={`h-full rounded-full ${tone}`} initial={{ width: 0 }} animate={{ width: `${Math.max(2, Math.min(100, pct))}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  )
}

function MonthBars({ months }: { months: Stats['months'] }) {
  if (!months.length) return <p className="text-wine-soft">Sin movimientos de dinero en este periodo.</p>
  const max = Math.max(...months.flatMap((m) => [m.income, m.expense]), 1)
  return (
    <div className="flex h-56 items-end gap-3 overflow-x-auto pb-1 sm:gap-6">
      {months.map((m) => {
        const [y, mm] = m.month.split('-')
        return (
          <div key={m.month} className="flex h-full min-w-14 flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center gap-1.5">
              {[
                { v: m.income, cls: 'bg-cherry', label: 'Ingresos' },
                { v: m.expense, cls: 'bg-wine/25', label: 'Gastos' },
              ].map((b) => (
                <motion.div
                  key={b.label}
                  title={`${b.label}: ${formatCop(b.v)}`}
                  aria-label={`${b.label} ${monthNames[Number(mm) - 1]}: ${formatCop(b.v)}`}
                  role="img"
                  className={`w-full max-w-9 rounded-t-[8px] ${b.cls}`}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(1, (b.v / max) * 100)}%` }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </div>
            <span className="text-[13px] text-wine-soft">
              {monthNames[Number(mm) - 1]} {y.slice(2)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

