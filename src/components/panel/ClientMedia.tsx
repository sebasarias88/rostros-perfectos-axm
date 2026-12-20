import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Camera, FileSignature, ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '#/components/Button'
import { Skeleton } from '#/components/Skeleton'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card } from '#/components/ui/PageHeader'
import { Select } from '#/components/ui/Select'
import { Switch } from '#/components/ui/Switch'
import { toWebp } from '#/lib/image'
import { fmt } from '#/lib/time'
import { deletePhoto, getClientMedia, setPhotoPublic, signConsent } from '#/server/panel/media'
import { SignaturePad } from './SignaturePad'

type Visit = { id: string; startsAt: number; serviceName: string; status: string }
type Media = Awaited<ReturnType<typeof getClientMedia>>
type Photo = Media['photos'][number]

const kindLabels: Record<Photo['kind'], string> = { before: 'Antes', after: 'Después', progress: 'Proceso' }

export function ClientMedia({ clientId, clientName, visits, isOwner }: { clientId: string; clientName: string; visits: Visit[]; isOwner: boolean }) {
  const key = ['client-media', clientId]
  const q = useQuery({ queryKey: key, queryFn: () => getClientMedia({ data: { clientId } }) })
  const [uploading, setUploading] = useState(false)
  const [signing, setSigning] = useState(false)
  const [viewing, setViewing] = useState<Media['consents'][number] | null>(null)
  const [zoom, setZoom] = useState<Photo | null>(null)

  return (
    <section className="mt-10" aria-labelledby="media-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="media-title" className="font-display text-2xl">
          Fotos y consentimientos
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={q.isPending} onClick={() => setSigning(true)}>
            <FileSignature size={16} /> Firmar consentimiento
          </Button>
          <Button disabled={q.isPending} onClick={() => setUploading(true)}>
            <ImagePlus size={16} /> Subir foto
          </Button>
        </div>
      </div>

      {q.isPending ? (
        <div aria-busy className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <span role="status" className="sr-only">
            Cargando…
          </span>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-[18px]" />
          ))}
        </div>
      ) : q.isError ? (
        <p role="alert" className="text-cherry">
          No se pudieron cargar las fotos.
        </p>
      ) : (
        <div className="grid gap-4">
          {q.data.consents.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {q.data.consents.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setViewing(c)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-[14px]">
                    <FileSignature size={15} className="text-cherry" /> {c.name} · {fmt.short(c.signedAt)}
                    {c.allowsPublicPhotos && <Badge tone="green">Autoriza fotos</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q.data.photos.length === 0 ? (
            <Card className="flex items-center gap-4">
              <Camera className="shrink-0 text-cherry" />
              <p className="text-wine-soft">Sin fotos todavía. Sube el antes y el después de cada visita para seguir su evolución.</p>
            </Card>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <AnimatePresence initial={false}>
                {q.data.photos.map((p) => (
                  <motion.li key={p.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                    <PhotoCard p={p} media={q.data} queryKey={key} isOwner={isOwner} onOpen={() => setZoom(p)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          {isOwner && !q.data.photoPermission && q.data.photos.length > 0 && (
            <p className="text-[14px] text-muted">Para mostrar fotos en la web, {clientName.split(' ')[0]} debe firmar un consentimiento marcando la autorización de fotos.</p>
          )}
        </div>
      )}

      {uploading && <UploadDialog clientId={clientId} visits={visits} queryKey={key} onClose={() => setUploading(false)} />}
      {signing && q.data && <ConsentDialog clientId={clientId} clientName={clientName} templates={q.data.templates} visits={visits} queryKey={key} onClose={() => setSigning(false)} />}
      {viewing && (
        <Dialog open onClose={() => setViewing(null)} title={viewing.name}>
          <div className="grid gap-4">
            <p className="whitespace-pre-line text-[15px] leading-relaxed">{viewing.bodySnapshot}</p>
            <p className="text-[15px]">
              Autorización de fotos para la web: <strong>{viewing.allowsPublicPhotos ? 'Sí' : 'No'}</strong>
            </p>
            <img src={`/api/panel/signature/${viewing.id}`} alt={`Firma de ${clientName}`} className="h-36 w-full rounded-[16px] border border-line bg-white object-contain" />
            <p className="text-[14px] text-muted">
              Firmado por {clientName} el {fmt.long(viewing.signedAt)} a las {fmt.time(viewing.signedAt)}
            </p>
          </div>
        </Dialog>
      )}
      {zoom && (
        <Dialog open onClose={() => setZoom(null)} title={`${kindLabels[zoom.kind]}${zoom.serviceName ? ` · ${zoom.serviceName}` : ''}`}>
          <img src={`/api/panel/photo/${zoom.id}`} alt={`${kindLabels[zoom.kind]} de ${clientName}`} className="max-h-[70vh] w-full rounded-[16px] object-contain" />
        </Dialog>
      )}
    </section>
  )
}

function PhotoCard({ p, media, queryKey, isOwner, onOpen }: { p: Photo; media: Media; queryKey: string[]; isOwner: boolean; onOpen: () => void }) {
  const qc = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const blocked = !p.servicePublic ? 'Servicio interno o sin cita: no se publica' : !media.photoPermission ? 'Falta autorización firmada' : null

  async function toggle(value: boolean) {
    setSaving(true)
    setError(null)
    try {
      await setPhotoPublic({ data: { id: p.id, value } })
      await qc.invalidateQueries({ queryKey })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }
  async function remove() {
    setSaving(true)
    try {
      await deletePhoto({ data: { id: p.id } })
      await qc.invalidateQueries({ queryKey })
    } catch {
      setSaving(false)
      setError('No se pudo borrar')
    }
  }
  return (
    <Card className="grid gap-2 !p-2.5">
      <button type="button" onClick={onOpen} className="relative block overflow-hidden rounded-[14px] bg-photo" aria-label={`Ver foto ${kindLabels[p.kind].toLowerCase()} en grande`}>
        <img src={`/api/panel/photo/${p.id}`} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
        <span className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.kind === 'after' ? 'bg-cherry text-white' : 'bg-white text-wine'}`}>{kindLabels[p.kind]}</span>
      </button>
      <p className="truncate px-1 text-[13px] text-wine-soft">
        {p.serviceName ?? 'Sin cita'} · {fmt.short(p.createdAt)}
      </p>
      {isOwner && (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[13px]" title={blocked ?? undefined}>
            En la web
          </span>
          <Switch label="Mostrar en la galería de la web" checked={p.publicConsent} saving={saving} onChange={toggle} />
        </div>
      )}
      {isOwner && blocked && !p.publicConsent && <p className="px-1 text-[12px] leading-snug text-muted">{blocked}</p>}
      {error && (
        <p role="alert" className="px-1 text-[12px] text-cherry">
          {error}
        </p>
      )}
      {media.canDelete &&
        (confirming ? (
          <div className="flex gap-2 px-1">
            <Button variant="outline" className="!min-h-9 !px-3 !py-1.5 text-[13px]" onClick={() => setConfirming(false)}>
              No
            </Button>
            <Button className="!min-h-9 !px-3 !py-1.5 text-[13px]" loading={saving} onClick={remove}>
              Borrar definitivo
            </Button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="inline-flex min-h-9 items-center gap-1.5 px-1 text-[13px] text-muted hover:text-cherry">
            <Trash2 size={14} /> Borrar
          </button>
        ))}
    </Card>
  )
}

function visitOptions(visits: Visit[]) {
  return [
    { value: '', label: 'Sin relacionar con una cita' },
    ...visits.filter((v) => v.status !== 'cancelled').map((v) => ({ value: v.id, label: v.serviceName, hint: `${fmt.short(v.startsAt)} · ${fmt.time(v.startsAt)}` })),
  ]
}

function UploadDialog({ clientId, visits, queryKey, onClose }: { clientId: string; visits: Visit[]; queryKey: string[]; onClose: () => void }) {
  const qc = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState('before')
  const [appointmentId, setAppointmentId] = useState(visits.find((v) => v.status !== 'cancelled')?.id ?? '')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!files.length) return setError('Elige al menos una foto')
    setBusy(true)
    setError(null)
    try {
      for (const f of files) {
        const blob = await toWebp(f)
        const form = new FormData()
        form.set('clientId', clientId)
        form.set('kind', kind)
        form.set('appointmentId', appointmentId)
        form.set('file', new File([blob], 'photo.webp', { type: 'image/webp' }))
        const res = await fetch('/api/panel/photos', { method: 'POST', body: form })
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'No se pudo subir')
      }
      await qc.invalidateQueries({ queryKey })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo subir')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title="Subir fotos">
      <div className="grid gap-4">
        <Select
          label="Tipo"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'before', label: 'Antes' },
            { value: 'after', label: 'Después' },
            { value: 'progress', label: 'Proceso o control' },
          ]}
        />
        <Select label="Cita" value={appointmentId} onChange={setAppointmentId} options={visitOptions(visits)} />
        <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))} />
        <button type="button" onClick={() => input.current?.click()} className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-line-strong bg-cherry-soft text-wine-soft">
          <Camera />
          {files.length ? `${files.length} foto(s) elegida(s)` : 'Tomar o elegir fotos (máximo 6)'}
        </button>
        <p className="text-[13px] text-muted">Las fotos se guardan privadas. Solo el equipo las ve, a menos que Natalia autorice mostrarlas en la web.</p>
        {error && (
          <p role="alert" className="text-[14px] text-cherry">
            {error}
          </p>
        )}
        <Button loading={busy} onClick={save}>
          Subir
        </Button>
      </div>
    </Dialog>
  )
}

function ConsentDialog({
  clientId,
  clientName,
  templates,
  visits,
  queryKey,
  onClose,
}: {
  clientId: string
  clientName: string
  templates: Media['templates']
  visits: Visit[]
  queryKey: string[]
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '')
  const [appointmentId, setAppointmentId] = useState(visits.find((v) => v.status !== 'cancelled')?.id ?? '')
  const [photos, setPhotos] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tpl = templates.find((t) => t.id === templateId)

  async function save() {
    if (!signature) return setError('Falta la firma')
    setBusy(true)
    setError(null)
    try {
      await signConsent({ data: { clientId, templateId, appointmentId: appointmentId || null, allowsPublicPhotos: photos, signature } })
      await qc.invalidateQueries({ queryKey })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
      setBusy(false)
    }
  }
  return (
    <Dialog open onClose={onClose} title="Consentimiento informado">
      <div className="grid gap-4">
        <Select label="Formato" value={templateId} onChange={setTemplateId} options={templates.map((t) => ({ value: t.id, label: t.name }))} />
        <Select label="Cita" value={appointmentId} onChange={setAppointmentId} options={visitOptions(visits)} />
        {tpl && <p className="max-h-48 overflow-y-auto whitespace-pre-line rounded-[16px] bg-cherry-soft p-4 text-[15px] leading-relaxed">{tpl.body}</p>}
        <label className="flex items-start gap-3 rounded-[16px] border border-line p-4">
          <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} className="mt-1 size-5 accent-cherry" />
          <span className="text-[15px]">Autorizo que las fotos de mis resultados se muestren en la página web y redes del centro, sin mi nombre. Puedo retirar este permiso cuando quiera.</span>
        </label>
        <p className="text-[14px] font-semibold">Firma de {clientName}</p>
        <SignaturePad onChange={setSignature} />
        {error && (
          <p role="alert" className="text-[14px] text-cherry">
            {error}
          </p>
        )}
        <Button loading={busy} onClick={save}>
          Guardar consentimiento firmado
        </Button>
      </div>
    </Dialog>
  )
}
