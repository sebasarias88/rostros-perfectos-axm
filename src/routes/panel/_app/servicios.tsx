import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextArea, TextField } from '#/components/Field'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { Switch } from '#/components/ui/Switch'
import { formatCop, formatDuration } from '#/lib/format'
import { listServicesAdmin, toggleService, updateService } from '#/server/panel/catalog'

export const Route = createFileRoute('/panel/_app/servicios')({
  loader: () => listServicesAdmin(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Servicios · Panel' }] }),
  component: ServicesAdmin,
})

type Svc = Awaited<ReturnType<typeof listServicesAdmin>>['services'][number]

function ServicesAdmin() {
  const { categories, services } = Route.useLoaderData()
  const router = useRouter()
  const [editing, setEditing] = useState<Svc | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const pendingReview = services.filter((s) => s.needsReview).length

  async function toggle(s: Svc, field: 'isPublic' | 'isActive', value: boolean) {
    setSaving(`${s.id}:${field}`)
    try {
      await toggleService({ data: { id: s.id, field, value } })
      await router.invalidate()
    } finally {
      setSaving(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Servicios"
        subtitle={pendingReview ? `${pendingReview} con precio o duración por confirmar` : 'Todo confirmado'}
      />
      {categories.map((c) => {
        const items = services.filter((s) => s.categoryId === c.id)
        if (!items.length) return null
        return (
          <section key={c.id} className="mb-10">
            <h2 className="mb-3 font-display text-2xl">{c.name}</h2>
            <ul className="grid gap-2">
              {items.map((s) => (
                <li key={s.id}>
                  <Card className="flex flex-wrap items-center gap-4 !py-4">
                    <button type="button" onClick={() => setEditing(s)} className="min-w-0 flex-1 text-left">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{s.name}</span>
                        {s.needsReview && <Badge tone="amber">Por confirmar</Badge>}
                        {!s.isPublic && <Badge>Interno</Badge>}
                      </span>
                      <span className="text-[14px] text-wine-soft">
                        {s.priceCop != null ? formatCop(s.priceCop) : 'Sin precio'} · {formatDuration(s.durationMin)}
                        {s.depositCop ? ` · abono ${formatCop(s.depositCop)}` : ''}
                      </span>
                    </button>
                    <label className="flex items-center gap-2 text-[13px] text-muted">
                      En la web
                      <Switch label={`Mostrar ${s.name} en la web`} checked={s.isPublic} saving={saving === `${s.id}:isPublic`} onChange={(v) => toggle(s, 'isPublic', v)} />
                    </label>
                    <label className="flex items-center gap-2 text-[13px] text-muted">
                      Activo
                      <Switch label={`Activar ${s.name}`} checked={s.isActive} saving={saving === `${s.id}:isActive`} onChange={(v) => toggle(s, 'isActive', v)} />
                    </label>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {editing && (
        <ServiceDialog
          key={editing.id}
          service={editing}
          categories={categories.map((c) => ({ value: c.id, label: c.name }))}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function ServiceDialog({ service, categories, onClose }: { service: Svc; categories: { value: string; label: string }[]; onClose: () => void }) {
  const router = useRouter()
  const [f, setF] = useState({
    name: service.name,
    shortDescription: service.shortDescription,
    description: service.description ?? '',
    durationMin: String(service.durationMin),
    bufferMin: String(service.bufferMin),
    priceCop: service.priceCop != null ? String(service.priceCop) : '',
    depositCop: String(service.depositCop),
    touchUpDays: service.touchUpDays != null ? String(service.touchUpDays) : '',
    categoryId: service.categoryId,
    isPriceFrom: service.isPriceFrom,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const num = (v: string) => Number(v.replace(/\D/g, '') || 0)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function save() {
    setBusy(true)
    setError(null)
    try {
      await updateService({
        data: {
          id: service.id,
          name: f.name,
          shortDescription: f.shortDescription,
          description: f.description || null,
          durationMin: num(f.durationMin),
          bufferMin: num(f.bufferMin),
          priceCop: f.priceCop.trim() ? num(f.priceCop) : null,
          isPriceFrom: f.isPriceFrom,
          depositCop: num(f.depositCop),
          touchUpDays: f.touchUpDays.trim() ? num(f.touchUpDays) : null,
          categoryId: f.categoryId,
        },
      })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title="Editar servicio" wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Nombre" value={f.name} onChange={set('name')} />
        <Select label="Categoría" value={f.categoryId} options={categories} onChange={(v) => setF((x) => ({ ...x, categoryId: v }))} />
        <div className="sm:col-span-2">
          <TextField label="Frase corta" value={f.shortDescription} onChange={set('shortDescription')} />
        </div>
        <div className="sm:col-span-2">
          <TextArea label="Descripción" value={f.description} onChange={set('description')} />
        </div>
        <TextField label="Precio (COP)" inputMode="numeric" value={f.priceCop} onChange={set('priceCop')} hint="Vacío = “Consultar precio”." />
        <TextField label="Abono (COP)" inputMode="numeric" value={f.depositCop} onChange={set('depositCop')} />
        <TextField label="Duración (min)" inputMode="numeric" value={f.durationMin} onChange={set('durationMin')} />
        <TextField label="Limpieza entre citas (min)" inputMode="numeric" value={f.bufferMin} onChange={set('bufferMin')} />
        <TextField label="Retoque cada (días)" inputMode="numeric" value={f.touchUpDays} onChange={set('touchUpDays')} hint="Para el recordatorio automático." />
        <label className="flex items-center gap-3 self-end pb-3 text-[15px]">
          <Switch label="Mostrar “desde” antes del precio" checked={f.isPriceFrom} onChange={(v) => setF((x) => ({ ...x, isPriceFrom: v }))} />
          Mostrar “desde”
        </label>
        {error && <p role="alert" className="text-[14px] text-cherry sm:col-span-2">{error}</p>}
        <Button loading={busy} onClick={save} className="sm:col-span-2">
          Guardar y confirmar
        </Button>
      </div>
    </Dialog>
  )
}
