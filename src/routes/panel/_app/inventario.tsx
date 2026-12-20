import { createFileRoute, useRouter } from '@tanstack/react-router'
import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { formatCop } from '#/lib/format'
import { adjustStock, listProducts, saveProduct } from '#/server/panel/inventory'

export const Route = createFileRoute('/panel/_app/inventario')({
  loader: () => listProducts(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Inventario · Panel' }] }),
  component: InventoryPage,
})

type Product = Awaited<ReturnType<typeof listProducts>>[number]

function InventoryPage() {
  const list = Route.useLoaderData()
  const [adjusting, setAdjusting] = useState<{ p: Product; sign: 1 | -1 } | null>(null)
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const low = list.filter((p) => p.stockQty <= p.minQty)
  const value = list.reduce((a, p) => a + Math.max(0, p.stockQty) * p.unitCostCop, 0)

  return (
    <>
      <PageHeader
        title="Inventario"
        subtitle={`${list.length} insumos · valor en bodega ${formatCop(value)}`}
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus size={17} /> Nuevo insumo
          </Button>
        }
      />
      {low.length > 0 && (
        <p className="mb-6 rounded-[18px] bg-cherry-soft px-5 py-4 font-semibold text-cherry">
          {low.length} insumo(s) en o por debajo del mínimo: {low.map((p) => p.name).join(', ')}
        </p>
      )}
      {list.length === 0 ? (
        <EmptyState title="Sin insumos" text="Agrega los productos que usas en cada servicio." />
      ) : (
        <ul className="grid gap-2">
          {list.map((p) => (
            <li key={p.id}>
              <Card className="flex flex-wrap items-center gap-4 !py-4">
                <button type="button" onClick={() => setEditing(p)} className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{p.name}</span>
                    {p.needsReview && <Badge tone="amber">Por confirmar</Badge>}
                    {p.stockQty <= p.minQty && <Badge tone="red">Stock bajo</Badge>}
                  </span>
                  <span className="text-[14px] text-wine-soft">
                    Mínimo {p.minQty} · {formatCop(p.unitCostCop)} por {p.unit}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`Restar ${p.name}`} onClick={() => setAdjusting({ p, sign: -1 })} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong">
                    <Minus size={17} />
                  </button>
                  <span className="w-20 text-center">
                    <span className="block font-display text-2xl">{p.stockQty}</span>
                    <span className="text-[12px] text-muted">{p.unit}</span>
                  </span>
                  <button type="button" aria-label={`Sumar ${p.name}`} onClick={() => setAdjusting({ p, sign: 1 })} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong">
                    <Plus size={17} />
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {adjusting && <AdjustDialog key={adjusting.p.id + adjusting.sign} {...adjusting} onClose={() => setAdjusting(null)} />}
      {editing && <ProductDialog key={editing === 'new' ? 'new' : editing.id} product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function AdjustDialog({ p, sign, onClose }: { p: Product; sign: 1 | -1; onClose: () => void }) {
  const router = useRouter()
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState(sign > 0 ? 'purchase' : 'adjustment')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function save() {
    const n = Number(qty.replace(/\D/g, ''))
    if (!n) return setError('Escribe la cantidad')
    setBusy(true)
    try {
      await adjustStock({ data: { productId: p.id, qtyDelta: n * sign, reason: reason as never } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={`${sign > 0 ? 'Entrada' : 'Salida'}: ${p.name}`}>
      <div className="grid gap-4">
        <TextField label={`Cantidad (${p.unit})`} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        <Select
          label="Motivo"
          value={reason}
          options={
            sign > 0
              ? [
                  { value: 'purchase', label: 'Compra' },
                  { value: 'adjustment', label: 'Ajuste de conteo' },
                ]
              : [
                  { value: 'adjustment', label: 'Ajuste de conteo' },
                  { value: 'sale', label: 'Venta' },
                  { value: 'expired', label: 'Vencido o dañado' },
                ]
          }
          onChange={setReason}
        />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}

function ProductDialog({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({
    name: product?.name ?? '',
    unit: product?.unit ?? 'unidad',
    minQty: String(product?.minQty ?? 0),
    unitCostCop: String(product?.unitCostCop ?? ''),
    supplier: product?.supplier ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  async function save() {
    setBusy(true)
    setError(null)
    try {
      await saveProduct({
        data: {
          id: product?.id,
          name: f.name,
          unit: f.unit,
          minQty: Number(f.minQty.replace(/\D/g, '') || 0),
          unitCostCop: Number(f.unitCostCop.replace(/\D/g, '') || 0),
          supplier: f.supplier,
        },
      })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title={product ? 'Editar insumo' : 'Nuevo insumo'}>
      <div className="grid gap-4">
        <TextField label="Nombre" value={f.name} onChange={set('name')} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Unidad" value={f.unit} onChange={set('unit')} hint="ml, frasco, caja…" />
          <TextField label="Mínimo" inputMode="numeric" value={f.minQty} onChange={set('minQty')} />
        </div>
        <TextField label="Costo por unidad (COP)" inputMode="numeric" value={f.unitCostCop} onChange={set('unitCostCop')} />
        <TextField label="Proveedor" value={f.supplier} onChange={set('supplier')} />
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}
