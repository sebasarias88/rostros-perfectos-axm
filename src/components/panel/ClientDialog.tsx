import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/Button'
import { TextField } from '#/components/Field'
import { Dialog } from '#/components/ui/Dialog'
import { saveClient } from '#/server/panel/clients'

export function ClientDialog({
  open,
  onClose,
  initial,
}: {
  open: boolean
  onClose: () => void
  initial?: { id: string; fullName: string; phone: string; email: string | null; birthday: string | null; documentNumber: string | null; notes: string | null; clinicalNotes: string | null }
}) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: initial?.fullName ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    birthday: initial?.birthday ?? '',
    documentNumber: initial?.documentNumber ?? '',
    notes: initial?.notes ?? '',
    clinicalNotes: initial?.clinicalNotes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const res = await saveClient({ data: { ...form, id: initial?.id } })
      onClose()
      await navigate({ to: '/panel/clientas/$id', params: { id: res.id } })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={initial ? 'Editar clienta' : 'Nueva clienta'} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Nombre completo" value={form.fullName} onChange={set('fullName')} />
        <TextField label="Celular" inputMode="tel" value={form.phone} onChange={set('phone')} />
        <TextField label="Correo" type="email" value={form.email} onChange={set('email')} />
        <TextField label="Cumpleaños" type="date" value={form.birthday} onChange={set('birthday')} />
        <TextField label="Cédula" value={form.documentNumber} onChange={set('documentNumber')} hint="Para la factura electrónica." />
        <div className="sm:col-span-2 grid gap-4">
          <label className="grid gap-2 text-[14px] font-semibold">
            Notas
            <textarea rows={2} value={form.notes} onChange={set('notes')} className="rounded-2xl border border-line-strong px-4 py-3 font-normal outline-none focus:border-cherry" />
          </label>
          <label className="grid gap-2 text-[14px] font-semibold">
            Notas clínicas (alergias, cuidados)
            <textarea rows={2} value={form.clinicalNotes} onChange={set('clinicalNotes')} className="rounded-2xl border border-line-strong px-4 py-3 font-normal outline-none focus:border-cherry" />
          </label>
        </div>
        {error && <p role="alert" className="text-[14px] text-cherry sm:col-span-2">{error}</p>}
        <Button loading={busy} onClick={save} className="sm:col-span-2">
          Guardar
        </Button>
      </div>
    </Dialog>
  )
}
