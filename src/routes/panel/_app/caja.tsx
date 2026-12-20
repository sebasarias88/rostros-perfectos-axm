import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { Dialog } from '#/components/ui/Dialog'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { formatCop } from '#/lib/format'
import { methodLabels, methodOptions } from '#/lib/labels'
import { fmt, todayBogota } from '#/lib/time'
import { addExpense, addIncome, getMoney } from '#/server/panel/money'

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const Route = createFileRoute('/panel/_app/caja')({
  validateSearch: z.object({ desde: date.optional(), hasta: date.optional() }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => {
    const today = todayBogota()
    return getMoney({ data: { from: deps.desde ?? `${today.slice(0, 7)}-01`, to: deps.hasta ?? today } })
  },
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Caja · Panel' }] }),
  component: CashPage,
})

const kindLabels: Record<string, string> = {
  service: 'Servicio',
  deposit: 'Abono',
  package: 'Paquete',
  course: 'Curso',
  gift_card: 'Bono',
  product: 'Producto',
  other: 'Otro',
}

function CashPage() {
  const m = Route.useLoaderData()
  const search = Route.useSearch()
  const today = todayBogota()
  const from = search.desde ?? `${today.slice(0, 7)}-01`
  const to = search.hasta ?? today
  const navigate = useNavigate({ from: Route.fullPath })
  const [dialog, setDialog] = useState<'expense' | 'income' | null>(null)
  const [tab, setTab] = useState<'in' | 'out'>('in')

  return (
    <>
      <PageHeader
        title="Caja"
        subtitle="Ingresos, gastos y utilidad"
        actions={
          <>
            <Button variant="outline" onClick={() => setDialog('income')}>
              <Plus size={17} /> Ingreso
            </Button>
            <Button onClick={() => setDialog('expense')}>
              <Plus size={17} /> Gasto
            </Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <TextField label="Desde" type="date" value={from} onChange={(e) => e.target.value && navigate({ search: { desde: e.target.value, hasta: to } })} />
        <TextField label="Hasta" type="date" value={to} onChange={(e) => e.target.value && navigate({ search: { desde: from, hasta: e.target.value } })} />
        <Button variant="outline" onClick={() => navigate({ search: { desde: today, hasta: today } })}>
          Hoy
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-[13px] text-muted">Ingresos</p>
          <p className="mt-2 font-display text-3xl">{formatCop(m.totalIn)}</p>
        </Card>
        <Card>
          <p className="text-[13px] text-muted">Gastos</p>
          <p className="mt-2 font-display text-3xl">{formatCop(m.totalOut)}</p>
        </Card>
        <Card className="!border-cherry/40">
          <p className="text-[13px] text-muted">Utilidad</p>
          <p className={`mt-2 font-display text-3xl ${m.net >= 0 ? 'text-cherry' : ''}`}>{formatCop(m.net)}</p>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 font-display text-2xl">Por medio de pago</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(m.byMethod)
          .filter(([, v]) => v !== 0)
          .map(([k, v]) => (
            <Card key={k} className="!p-4">
              <p className="text-[13px] text-muted">{methodLabels[k]}</p>
              <p className="mt-1 text-lg font-semibold">{formatCop(v)}</p>
            </Card>
          ))}
        {Object.values(m.byMethod).every((v) => v === 0) && <p className="col-span-full text-muted">Sin movimientos en este periodo.</p>}
      </div>

      <div className="mb-4 mt-10 flex gap-2" role="tablist">
        {(['in', 'out'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-5 py-2.5 text-[15px] font-semibold ${tab === t ? 'bg-wine text-white' : 'bg-white text-wine-soft'}`}
          >
            {t === 'in' ? `Ingresos (${m.income.length})` : `Gastos (${m.expenses.length})`}
          </button>
        ))}
      </div>
      {tab === 'in' ? (
        m.income.length === 0 ? (
          <EmptyState title="Sin ingresos en este periodo" />
        ) : (
          <ul className="grid gap-2">
            {m.income.map((p) => (
              <li key={p.id}>
                <Card className="flex flex-wrap items-center gap-4 !py-3.5">
                  <span className="w-24 text-[14px] text-muted">{fmt.short(p.paidAt)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.clientName ?? p.notes ?? kindLabels[p.kind]}</span>
                    <span className="text-[13px] text-muted">
                      {kindLabels[p.kind]} · {methodLabels[p.method]}
                    </span>
                  </span>
                  <span className="font-semibold">{formatCop(p.amountCop)}</span>
                </Card>
              </li>
            ))}
          </ul>
        )
      ) : m.expenses.length === 0 ? (
        <EmptyState title="Sin gastos en este periodo" />
      ) : (
        <ul className="grid gap-2">
          {m.expenses.map((e) => (
            <li key={e.id}>
              <Card className="flex flex-wrap items-center gap-4 !py-3.5">
                <span className="w-24 text-[14px] text-muted">{fmt.short(e.paidAt)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{e.description}</span>
                  <span className="text-[13px] text-muted">
                    {e.category} · {methodLabels[e.method]}
                  </span>
                </span>
                <span className="font-semibold">− {formatCop(e.amountCop)}</span>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <MoneyDialog kind={dialog} onClose={() => setDialog(null)} categories={m.categories.map((c) => ({ value: c.id, label: c.name }))} />
    </>
  )
}

function MoneyDialog({ kind, onClose, categories }: { kind: 'expense' | 'income' | null; onClose: () => void; categories: { value: string; label: string }[] }) {
  const router = useRouter()
  const [f, setF] = useState({ amount: '', method: 'cash', description: '', categoryId: '', incomeKind: 'product', date: todayBogota() })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const amountCop = Number(f.amount.replace(/\D/g, ''))
    if (!amountCop) return setError('Escribe el valor')
    if (f.description.trim().length < 2) return setError('Escribe una descripción')
    if (kind === 'expense' && !f.categoryId) return setError('Elige la categoría')
    setBusy(true)
    setError(null)
    try {
      if (kind === 'expense')
        await addExpense({ data: { amountCop, method: f.method as never, description: f.description, categoryId: f.categoryId, date: f.date } })
      else await addIncome({ data: { amountCop, method: f.method as never, notes: f.description, kind: f.incomeKind as never, date: f.date } })
      await router.invalidate()
      setF((x) => ({ ...x, amount: '', description: '' }))
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={kind !== null} onClose={onClose} title={kind === 'expense' ? 'Registrar gasto' : 'Registrar ingreso'}>
      <div className="grid gap-4">
        <TextField label="Valor (COP)" inputMode="numeric" value={f.amount} onChange={(e) => setF((x) => ({ ...x, amount: e.target.value }))} />
        <TextField label="Descripción" value={f.description} onChange={(e) => setF((x) => ({ ...x, description: e.target.value }))} />
        {kind === 'expense' ? (
          <Select label="Categoría" value={f.categoryId || null} options={categories} onChange={(v) => setF((x) => ({ ...x, categoryId: v }))} />
        ) : (
          <Select
            label="Tipo"
            value={f.incomeKind}
            options={[
              { value: 'product', label: 'Venta de producto' },
              { value: 'course', label: 'Curso' },
              { value: 'gift_card', label: 'Bono de regalo' },
              { value: 'other', label: 'Otro' },
            ]}
            onChange={(v) => setF((x) => ({ ...x, incomeKind: v }))}
          />
        )}
        <Select label="Medio de pago" value={f.method} options={methodOptions} onChange={(v) => setF((x) => ({ ...x, method: v }))} />
        <TextField label="Fecha" type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}
