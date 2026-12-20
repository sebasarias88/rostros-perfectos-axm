import { Link, createFileRoute } from '@tanstack/react-router'
import { AlertTriangle, Bell, CalendarClock, Receipt } from 'lucide-react'
import { Badge } from '#/components/ui/Badge'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { formatCop } from '#/lib/format'
import { statusLabels, statusTone } from '#/lib/labels'
import { bogotaToUtc, fmt } from '#/lib/time'
import { getDashboard } from '#/server/panel/dashboard'

export const Route = createFileRoute('/panel/_app/')({
  loader: () => getDashboard(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Inicio · Panel' }] }),
  component: Dashboard,
})

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card>
      <p className="text-[13px] text-muted">{label}</p>
      <p className={`mt-2 font-display text-[21px] leading-none md:text-[28px] ${accent ? 'text-cherry' : ''}`}>{value}</p>
    </Card>
  )
}

function Dashboard() {
  const d = Route.useLoaderData()
  const alerts = [
    d.depositsToVerify > 0 && { icon: Receipt, text: `${d.depositsToVerify} abono(s) por verificar`, to: '/panel/agenda' as const },
    d.pendingCount > 0 && { icon: CalendarClock, text: `${d.pendingCount} cita(s) por confirmar`, to: '/panel/agenda' as const },
    d.dueReminders > 0 && { icon: Bell, text: `${d.dueReminders} recordatorio(s) para enviar`, to: '/panel/recordatorios' as const },
    d.lowStock.length > 0 && { icon: AlertTriangle, text: `${d.lowStock.length} insumo(s) con stock bajo`, to: '/panel/inventario' as const },
  ].filter((a) => a !== false)

  return (
    <>
      <PageHeader title={`Hola, ${d.name}`} subtitle={fmt.long(bogotaToUtc(d.today, 720))} />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Citas hoy" value={String(d.todayAppointments.length)} />
        {d.incomeToday !== null && <Stat label="Ingresos hoy" value={formatCop(d.incomeToday)} accent />}
        {d.incomeMonth !== null && <Stat label="Ingresos del mes" value={formatCop(d.incomeMonth)} />}
        {d.incomeMonth !== null && d.expenseMonth !== null && (
          <Stat label="Utilidad del mes" value={formatCop(d.incomeMonth - d.expenseMonth)} />
        )}
        {d.incomeToday === null && <Stat label="Clientas nuevas (mes)" value={String(d.newClientsMonth)} />}
      </div>

      {alerts.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {alerts.map(({ icon: Icon, text, to }) => (
            <Link key={text} to={to} className="flex items-center gap-3 rounded-[18px] bg-cherry-soft px-5 py-4 text-[15px] font-semibold text-cherry">
              <Icon size={19} /> {text} →
            </Link>
          ))}
        </div>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl">Agenda de hoy</h2>
          <Link to="/panel/agenda" className="text-[15px] font-semibold text-cherry">
            Ver agenda →
          </Link>
        </div>
        {d.todayAppointments.length === 0 ? (
          <EmptyState title="Hoy no hay citas" text="Las reservas de la web aparecen aquí al instante." />
        ) : (
          <ul className="grid gap-3">
            {d.todayAppointments.map((a) => (
              <li key={a.id}>
                <Card className="flex items-center gap-5 !py-4">
                  <span className="w-20 shrink-0 font-display text-xl">{fmt.time(a.startsAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{a.clientName}</span>
                    <span className="block truncate text-[14px] text-wine-soft">{a.serviceName}</span>
                  </span>
                  <Badge tone={statusTone[a.status]}>{statusLabels[a.status]}</Badge>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
