import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextArea, TextField } from '#/components/Field'
import { Card, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Switch } from '#/components/ui/Switch'
import { weekdays } from '#/lib/labels'
import { getSettings, saveDeposit, saveHours } from '#/server/panel/settings'

export const Route = createFileRoute('/panel/_app/ajustes')({
  loader: () => getSettings(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Ajustes · Panel' }] }),
  component: SettingsPage,
})

const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

function SettingsPage() {
  const s = Route.useLoaderData()
  const router = useRouter()
  const [hours, setHours] = useState(
    [1, 2, 3, 4, 5, 6, 0].map(
      (w) => s.hours.find((h) => h.weekday === w) ?? { weekday: w, opensAt: 540, closesAt: 1140, isClosed: true },
    ),
  )
  const [deposit, setDeposit] = useState({
    enabled: s.deposit.enabled,
    defaultPct: String(s.deposit.defaultPct),
    policy: s.deposit.policy,
    account: s.deposit.accounts[0] ?? { method: 'Nequi', holder: '', number: '' },
  })
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ key: string; text: string; ok: boolean } | null>(null)

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key)
    setMsg(null)
    try {
      await fn()
      await router.invalidate()
      setMsg({ key, text: 'Guardado', ok: true })
    } catch (e) {
      setMsg({ key, text: e instanceof Error ? e.message : 'No se pudo guardar', ok: false })
    } finally {
      setBusy(null)
    }
  }
  const patch = (w: number, v: Partial<(typeof hours)[number]>) => setHours((hs) => hs.map((h) => (h.weekday === w ? { ...h, ...v } : h)))

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Horario de atención y política de abonos" />
      <Card>
        <h2 className="font-display text-2xl">Horario de atención</h2>
        <p className="mt-1 text-[14px] text-muted">La reserva en línea solo ofrece horas dentro de este horario.</p>
        <ul className="mt-6 grid gap-3">
          {hours.map((h) => (
            <li key={h.weekday} className="flex flex-wrap items-center gap-4 border-b border-line pb-3">
              <span className="w-28 font-semibold">{weekdays[h.weekday]}</span>
              <label className="flex items-center gap-2 text-[14px] text-muted">
                <Switch label={`Abrir ${weekdays[h.weekday]}`} checked={!h.isClosed} onChange={(v) => patch(h.weekday, { isClosed: !v })} />
                {h.isClosed ? 'Cerrado' : 'Abierto'}
              </label>
              {!h.isClosed && (
                <span className="flex items-center gap-2">
                  <input type="time" aria-label={`Apertura ${weekdays[h.weekday]}`} value={toTime(h.opensAt)} onChange={(e) => patch(h.weekday, { opensAt: toMin(e.target.value) })} className="h-11 rounded-xl border border-line-strong px-3" />
                  <span className="text-muted">a</span>
                  <input type="time" aria-label={`Cierre ${weekdays[h.weekday]}`} value={toTime(h.closesAt)} onChange={(e) => patch(h.weekday, { closesAt: toMin(e.target.value) })} className="h-11 rounded-xl border border-line-strong px-3" />
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center gap-4">
          <Button loading={busy === 'hours'} onClick={() => run('hours', () => saveHours({ data: hours }))}>
            Guardar horario
          </Button>
          {msg?.key === 'hours' && <p role="status" className={msg.ok ? 'text-[#1E6B3A]' : 'text-cherry'}>{msg.text}</p>}
        </div>
      </Card>

      <Card className="mt-6">
        <h2 className="font-display text-2xl">Abonos</h2>
        <label className="mt-4 flex items-center gap-3">
          <Switch label="Pedir abono para separar" checked={deposit.enabled} onChange={(v) => setDeposit((d) => ({ ...d, enabled: v }))} />
          Pedir abono para separar la cita
        </label>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <TextField label="Porcentaje por defecto" inputMode="numeric" value={deposit.defaultPct} onChange={(e) => setDeposit((d) => ({ ...d, defaultPct: e.target.value }))} hint="Se usa si el servicio no tiene un abono fijo." />
          <TextField label="Medio (Nequi, Bancolombia…)" value={deposit.account.method} onChange={(e) => setDeposit((d) => ({ ...d, account: { ...d.account, method: e.target.value } }))} />
          <TextField label="Número" value={deposit.account.number} onChange={(e) => setDeposit((d) => ({ ...d, account: { ...d.account, number: e.target.value } }))} />
          <TextField label="Titular" value={deposit.account.holder} onChange={(e) => setDeposit((d) => ({ ...d, account: { ...d.account, holder: e.target.value } }))} />
          <div className="sm:col-span-2">
            <TextArea label="Política que ve la clienta" value={deposit.policy} onChange={(e) => setDeposit((d) => ({ ...d, policy: e.target.value }))} />
          </div>
        </div>
        <div className="mt-6 flex items-center gap-4">
          <Button
            loading={busy === 'deposit'}
            onClick={() =>
              run('deposit', () =>
                saveDeposit({
                  data: {
                    enabled: deposit.enabled,
                    defaultPct: Number(deposit.defaultPct.replace(/\D/g, '') || 0),
                    policy: deposit.policy,
                    accounts: deposit.account.number ? [deposit.account] : [],
                  },
                }),
              )
            }
          >
            Guardar abonos
          </Button>
          {msg?.key === 'deposit' && <p role="status" className={msg.ok ? 'text-[#1E6B3A]' : 'text-cherry'}>{msg.text}</p>}
        </div>
      </Card>
    </>
  )
}
