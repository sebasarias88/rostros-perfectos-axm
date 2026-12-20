import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { Skeleton } from '#/components/Skeleton'
import { Switch } from '#/components/ui/Switch'
import { formatCop } from '#/lib/format'
import { methodOptions } from '#/lib/labels'
import { addDays, todayBogota } from '#/lib/time'
import { createMemberLogin, getCommissions, getTeam, payCommission, saveMember } from '#/server/panel/team'

export const Route = createFileRoute('/panel/_app/equipo')({
  loader: () => getTeam(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Equipo · Panel' }] }),
  component: TeamPage,
})

type Team = Awaited<ReturnType<typeof getTeam>>
type Member = Team['members'][number]
type Row = Awaited<ReturnType<typeof getCommissions>>[number]

const roleLabels: Record<Member['role'], string> = { owner: 'Dueña', reception: 'Recepción', professional: 'Profesional' }
const roleHelp: Record<Member['role'], string> = {
  owner: 'Ve todo, incluido dinero y ajustes',
  reception: 'Agenda, clientas, recordatorios, inventario y academia; no ve dinero',
  professional: 'Solo ve su propia agenda y sus clientas',
}
const colors = ['#D91F3A', '#3A0A16', '#C2185B', '#E0663A', '#8E2A5C', '#B8860B']

function TeamPage() {
  const team = Route.useLoaderData()
  const [editing, setEditing] = useState<Member | 'new' | null>(null)
  const [login, setLogin] = useState<Member | null>(null)
  return (
    <>
      <PageHeader
        title="Equipo"
        subtitle="Quién atiende, qué servicios hace, su acceso y sus comisiones"
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus size={17} /> Agregar persona
          </Button>
        }
      />
      <ul className="mb-10 grid gap-3 md:grid-cols-2">
        {team.members.map((m) => (
          <li key={m.id}>
            <Card className="grid h-full gap-3">
              <div className="flex items-start gap-3">
                <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full" style={{ background: m.color }} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {m.name}
                    <Badge tone={m.role === 'owner' ? 'wine' : 'neutral'}>{roleLabels[m.role]}</Badge>
                    {!m.isActive && <Badge tone="amber">Inactiva</Badge>}
                  </p>
                  <p className="text-[14px] text-wine-soft">
                    {m.serviceIds.length} {m.serviceIds.length === 1 ? 'servicio' : 'servicios'} · comisión {m.commissionPct}%
                  </p>
                  <p className="text-[14px] text-muted">{m.loginEmail ? `Entra con ${m.loginEmail}` : 'Sin acceso al panel'}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setEditing(m)}>
                  Editar
                </Button>
                {!m.loginEmail && m.isActive && (
                  <Button variant="outline" onClick={() => setLogin(m)}>
                    <KeyRound size={16} /> Dar acceso
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <Commissions />
      {editing && <MemberDialog key={editing === 'new' ? 'new' : editing.id} member={editing === 'new' ? null : editing} services={team.services} onClose={() => setEditing(null)} />}
      {login && <LoginDialog member={login} onClose={() => setLogin(null)} />}
    </>
  )
}

const periods = [
  { value: 'this-half', label: 'Esta quincena' },
  { value: 'last-half', label: 'Quincena pasada' },
  { value: 'this-month', label: 'Este mes' },
  { value: 'last-month', label: 'Mes pasado' },
]

/** Colombian pay periods: 1–15 and 16–end of month. */
function periodRange(key: string, today = todayBogota()) {
  const [y, m, d] = today.split('-').map(Number)
  const ym = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, '0')}`
  const lastDay = (yy: number, mm: number) => addDays(`${ym(mm === 12 ? yy + 1 : yy, mm === 12 ? 1 : mm + 1)}-01`, -1)
  const prev = m === 1 ? [y - 1, 12] : [y, m - 1]
  switch (key) {
    case 'this-half':
      return d <= 15 ? { from: `${ym(y, m)}-01`, to: `${ym(y, m)}-15` } : { from: `${ym(y, m)}-16`, to: lastDay(y, m) }
    case 'last-half':
      return d <= 15 ? { from: `${ym(prev[0], prev[1])}-16`, to: lastDay(prev[0], prev[1]) } : { from: `${ym(y, m)}-01`, to: `${ym(y, m)}-15` }
    case 'last-month':
      return { from: `${ym(prev[0], prev[1])}-01`, to: lastDay(prev[0], prev[1]) }
    default:
      return { from: `${ym(y, m)}-01`, to: lastDay(y, m) }
  }
}

function Commissions() {
  const [period, setPeriod] = useState('this-half')
  const range = periodRange(period)
  const q = useQuery({ queryKey: ['commissions', range], queryFn: () => getCommissions({ data: range }) })
  const [paying, setPaying] = useState<Row | null>(null)
  return (
    <section aria-labelledby="commissions-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="commissions-title" className="font-display text-[26px]">
            Comisiones
          </h2>
          <p className="text-[15px] text-wine-soft">Porcentaje sobre lo cobrado en citas terminadas por cada persona.</p>
        </div>
        <div className="w-56">
          <Select label="Periodo" value={period} onChange={setPeriod} options={periods} />
        </div>
      </div>
      {q.isPending ? (
        <div aria-busy className="grid gap-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-20 rounded-[20px]" />
          ))}
        </div>
      ) : q.isError ? (
        <p role="alert" className="text-cherry">No se pudieron cargar las comisiones.</p>
      ) : q.data.length === 0 ? (
        <Card>
          <p className="text-wine-soft">Nadie del equipo tiene comisión configurada. Edita a una persona y ponle su porcentaje.</p>
        </Card>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((r) => (
            <li key={r.staffId}>
              <Card className="flex flex-wrap items-center gap-4 !py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-[14px] text-wine-soft">
                    {r.visits} {r.visits === 1 ? 'cita' : 'citas'} · base {formatCop(r.base)} · {r.pct}% = {formatCop(r.owed)}
                    {r.paidOut > 0 && ` · ya pagado ${formatCop(r.paidOut)}`}
                  </p>
                </div>
                <span className="font-display text-2xl">{formatCop(r.pending)}</span>
                {r.pending > 0 ? (
                  <Button onClick={() => setPaying(r)}>Pagar</Button>
                ) : (
                  <Badge tone="green">Al día</Badge>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {paying && <PayDialog row={paying} range={range} onClose={() => setPaying(null)} />}
    </section>
  )
}

function PayDialog({ row, range, onClose }: { row: Row; range: { from: string; to: string }; onClose: () => void }) {
  const qc = useQueryClient()
  const [amount, setAmount] = useState(String(row.pending))
  const [method, setMethod] = useState('cash')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    const n = Number(amount.replace(/\D/g, ''))
    if (!n) return setError('Escribe el valor')
    setBusy(true)
    try {
      await payCommission({ data: { ...range, staffId: row.staffId, amountCop: n, method: method as never } })
      await qc.invalidateQueries({ queryKey: ['commissions'] })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`Pagar comisión · ${row.name}`}>
      <div className="grid gap-4">
        <p className="text-[15px] text-wine-soft">El pago queda registrado también como gasto en la caja.</p>
        <TextField label="Valor (COP)" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select label="Medio de pago" value={method} onChange={setMethod} options={methodOptions.filter((o) => o.value !== 'gift_card')} />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Registrar pago
        </Button>
      </div>
    </Dialog>
  )
}

function MemberDialog({ member, services, onClose }: { member: Member | null; services: Team['services']; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({
    name: member?.name ?? '',
    role: member?.role ?? 'professional',
    phone: member?.phone ?? '',
    color: member?.color ?? colors[2],
    commissionPct: String(member?.commissionPct ?? 0),
    isActive: member?.isActive ?? true,
    serviceIds: member?.serviceIds ?? [],
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toggle = (id: string) => setF((x) => ({ ...x, serviceIds: x.serviceIds.includes(id) ? x.serviceIds.filter((s) => s !== id) : [...x.serviceIds, id] }))
  async function save() {
    setBusy(true)
    setError(null)
    try {
      await saveMember({
        data: { id: member?.id, ...f, commissionPct: Math.min(100, Number(f.commissionPct.replace(/\D/g, '') || 0)) },
      })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={member ? `Editar · ${member.name}` : 'Agregar persona'}>
      <div className="grid gap-4">
        <TextField label="Nombre" value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} />
        <Select
          label="Rol"
          value={f.role}
          onChange={(v) => setF((x) => ({ ...x, role: v as Member['role'] }))}
          options={(Object.keys(roleLabels) as Member['role'][]).map((r) => ({ value: r, label: roleLabels[r], hint: roleHelp[r] }))}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Celular" inputMode="tel" value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: e.target.value }))} />
          <TextField label="Comisión (%)" inputMode="numeric" value={f.commissionPct} onChange={(e) => setF((x) => ({ ...x, commissionPct: e.target.value }))} />
        </div>
        <fieldset>
          <legend className="mb-2 text-[14px] font-semibold">Color en la agenda</legend>
          <div className="flex gap-2">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={f.color === c}
                onClick={() => setF((x) => ({ ...x, color: c }))}
                className={`size-9 rounded-full ring-offset-2 ${f.color === c ? 'ring-2 ring-wine' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[14px] font-semibold">Servicios que hace</legend>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => {
              const on = f.serviceIds.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.id)}
                  className={`rounded-full border px-3.5 py-2 text-[14px] transition-colors ${on ? 'border-cherry bg-cherry text-white' : 'border-line-strong bg-white text-wine'}`}
                >
                  {s.name}
                  {!s.isPublic && ' · interno'}
                </button>
              )
            })}
          </div>
        </fieldset>
        <label className="flex items-center justify-between gap-4">
          <span>Activa (aparece en la agenda)</span>
          <Switch label="Activa" checked={f.isActive} onChange={(v) => setF((x) => ({ ...x, isActive: v }))} />
        </label>
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}

function LoginDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    setBusy(true)
    setError(null)
    try {
      await createMemberLogin({ data: { staffId: member.id, email, password } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`Acceso para ${member.name}`}>
      <div className="grid gap-4">
        <p className="text-[15px] text-wine-soft">
          {member.name} entrará en /panel con este correo. Como {roleLabels[member.role].toLowerCase()}: {roleHelp[member.role].toLowerCase()}.
        </p>
        <TextField label="Correo" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Contraseña inicial" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Mínimo 10 caracteres. Entrégasela en persona." />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Crear acceso
        </Button>
      </div>
    </Dialog>
  )
}
