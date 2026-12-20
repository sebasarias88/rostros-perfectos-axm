import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarClock, CheckCircle2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { z } from 'zod'
import { Button, buttonClass } from '#/components/Button'
import { TextArea } from '#/components/Field'
import { SlotPicker } from '#/components/booking/SlotPicker'
import { formatCop } from '#/lib/format'
import { site } from '#/lib/site'
import { fmt, todayBogota } from '#/lib/time'
import { whatsappLink } from '#/lib/whatsapp'
import { cancelByToken, getAppointmentByToken, rescheduleByToken } from '#/server/booking'

export const Route = createFileRoute('/cita/$token')({
  validateSearch: z.object({ nueva: z.boolean().optional() }),
  loader: ({ params }) => getAppointmentByToken({ data: { token: params.token } }),
  head: () => ({
    meta: [{ title: `Tu cita · ${site.name}` }, { name: 'robots', content: 'noindex' }],
  }),
  component: AppointmentPage,
})

const statusLabel: Record<string, string> = {
  pending: 'Pendiente de confirmar',
  confirmed: 'Confirmada',
  in_progress: 'En curso',
  completed: 'Realizada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
}

function AppointmentPage() {
  const appt = Route.useLoaderData()
  const { token } = Route.useParams()
  const { nueva } = Route.useSearch()
  const router = useRouter()
  const [mode, setMode] = useState<'view' | 'reschedule' | 'cancel'>('view')
  const [newTime, setNewTime] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [upload, setUpload] = useState<'idle' | 'sending' | 'done'>('idle')
  const fileRef = useRef<HTMLInputElement>(null)

  if (!appt) {
    return (
      <section className="container-site py-24">
        <h1 className="font-display text-4xl">No encontramos esta cita</h1>
        <p className="mt-4 text-wine-soft">Revisa el enlace o escríbenos por WhatsApp.</p>
        <Link to="/" className={buttonClass('primary', 'mt-8')}>
          Volver al inicio
        </Link>
      </section>
    )
  }

  const when = `${fmt.long(appt.startsAt)}, ${fmt.time(appt.startsAt)}`
  const needsDeposit = appt.depositCop > 0 && appt.depositStatus === 'awaiting_proof'
  const confirmMsg = `Hola Natalia, agendé ${appt.serviceName} para el ${when}. Mi código es ${appt.code}.${
    needsDeposit ? ` Ya envío el comprobante del abono de ${formatCop(appt.depositCop)}.` : ''
  }`

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await router.invalidate()
      setMode('view')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo salió mal. Intenta de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function sendProof(file: File) {
    setUpload('sending')
    setError(null)
    const body = new FormData()
    body.set('token', token)
    body.set('file', file)
    const res = await fetch('/api/deposit-proof', { method: 'POST', body })
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string }
      setError(j.error ?? 'No pudimos subir el comprobante.')
      setUpload('idle')
      return
    }
    setUpload('done')
    await router.invalidate()
  }

  return (
    <section className="container-site max-w-3xl pb-24 pt-12">
      <AnimatePresence>
        {nueva && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-10 flex items-start gap-4 rounded-[24px] bg-cherry-soft p-6"
          >
            <CheckCircle2 className="mt-1 shrink-0 text-cherry" />
            <div>
              <p className="font-display text-2xl">¡Tu cita quedó agendada!</p>
              <p className="mt-1 text-wine-soft">
                Guarda este enlace: desde aquí puedes ver, reprogramar o cancelar tu cita.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="eyebrow">Código {appt.code}</p>
      <h1 className="mt-3 font-display text-4xl md:text-5xl">{appt.serviceName}</h1>
      <p className="mt-3 text-xl text-wine-soft">{when}</p>
      <p className="mt-4 inline-flex rounded-full border border-line-strong px-4 py-2 text-[14px] font-semibold">
        {statusLabel[appt.status]}
      </p>
      <p className="mt-6 text-wine-soft">
        {site.address.street}, {site.address.city}
      </p>

      {needsDeposit && upload !== 'done' && (
        <div className="mt-10 rounded-[24px] border border-line p-7">
          <p className="font-display text-2xl">
            Abono para separar: <span className="text-cherry">{formatCop(appt.depositCop)}</span>
          </p>
          <ul className="mt-4 grid gap-2 text-[15px]">
            {appt.deposit.accounts.map((a) => (
              <li key={a.number}>
                <b className="capitalize">{a.method}</b> · {a.number} · {a.holder}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[14px] text-muted">{appt.deposit.policy}</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void sendProof(f)
            }}
          />
          <Button
            variant="outline"
            className="mt-6"
            loading={upload === 'sending'}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={17} /> Subir comprobante
          </Button>
        </div>
      )}
      {(upload === 'done' || appt.depositStatus === 'to_verify') && (
        <p className="mt-8 rounded-2xl bg-cherry-soft p-5">Recibimos tu comprobante. Natalia lo verifica y confirma tu cita.</p>
      )}

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-cherry-soft p-4 text-cherry">
          {error}
        </p>
      )}

      <AnimatePresence mode="wait">
        {mode === 'view' && (
          <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-10 flex flex-wrap gap-3">
            <a href={whatsappLink(confirmMsg)} className={buttonClass('primary')}>
              Enviar confirmación por WhatsApp
            </a>
            {appt.canChange && (
              <>
                <button type="button" className={buttonClass('outline')} onClick={() => setMode('reschedule')}>
                  <CalendarClock size={17} /> Reprogramar
                </button>
                <button type="button" className={buttonClass('ghost')} onClick={() => setMode('cancel')}>
                  Cancelar cita
                </button>
              </>
            )}
            {!appt.canChange && (appt.status === 'pending' || appt.status === 'confirmed') && (
              <p className="w-full text-[14px] text-muted">
                Los cambios se hacen con mínimo {appt.limitHours} horas de anticipación. Si necesitas algo, escríbenos.
              </p>
            )}
          </motion.div>
        )}

        {mode === 'reschedule' && (
          <motion.div key="re" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-10">
            <h2 className="mb-6 font-display text-3xl">Elige el nuevo horario</h2>
            <SlotPicker
              serviceId={appt.serviceId}
              today={todayBogota()}
              maxDaysAhead={60}
              value={newTime}
              onChange={setNewTime}
              ignoreToken={token}
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                disabled={!newTime}
                loading={busy}
                onClick={() => newTime && run(() => rescheduleByToken({ data: { token, startsAt: newTime } }))}
              >
                Guardar nuevo horario
              </Button>
              <button type="button" className={buttonClass('ghost')} onClick={() => setMode('view')}>
                Volver
              </button>
            </div>
          </motion.div>
        )}

        {mode === 'cancel' && (
          <motion.div key="cancel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-10 grid gap-5">
            <h2 className="font-display text-3xl">¿Seguro que quieres cancelar?</h2>
            <TextArea label="Cuéntanos el motivo (opcional)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex flex-wrap gap-3">
              <Button loading={busy} onClick={() => run(() => cancelByToken({ data: { token, reason } }))}>
                Sí, cancelar cita
              </Button>
              <button type="button" className={buttonClass('outline')} onClick={() => setMode('view')}>
                No, mantenerla
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
