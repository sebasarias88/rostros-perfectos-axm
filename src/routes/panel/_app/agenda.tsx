import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, FileText, MessageCircle, Plus } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useDebounced } from '#/lib/useDebounced'
import { z } from 'zod'
import { Button, buttonClass } from '#/components/Button'
import { TextArea, TextField } from '#/components/Field'
import { LoadingStatus, Skeleton } from '#/components/Skeleton'
import { Badge } from '#/components/ui/Badge'
import { Dialog } from '#/components/ui/Dialog'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { Select } from '#/components/ui/Select'
import { formatCop } from '#/lib/format'
import { methodOptions, statusLabels, statusTone } from '#/lib/labels'
import { addDays, bogotaToUtc, fmt, minutesLabel, todayBogota } from '#/lib/time'
import { whatsappLink } from '#/lib/whatsapp'
import {
  createPanelAppointment,
  getAgendaDay,
  getPanelBookingOptions,
  getPanelSlots,
  registerPayment,
  saveInternalNote,
  searchClients,
  setAppointmentStatus,
  verifyDeposit,
} from '#/server/panel/agenda'

export const Route = createFileRoute('/panel/_app/agenda')({
  validateSearch: z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
  loaderDeps: ({ search }) => ({ dia: search.dia }),
  loader: ({ deps }) => getAgendaDay({ data: { date: deps.dia ?? todayBogota() } }),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Agenda · Panel' }] }),
  component: AgendaPage,
})

type Appt = Awaited<ReturnType<typeof getAgendaDay>>[number]

const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({ value, label }))

function AgendaPage() {
  const rows = Route.useLoaderData()
  const { dia } = Route.useSearch()
  const date = dia ?? todayBogota()
  const navigate = useNavigate({ from: Route.fullPath })
  const [creating, setCreating] = useState(false)
  const go = (d: string) => navigate({ search: { dia: d } })

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={fmt.long(bogotaToUtc(date, 720))}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} /> Nueva cita
          </Button>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Día anterior" onClick={() => go(addDays(date, -1))} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-white">
          <ChevronLeft size={18} />
        </button>
        <button type="button" onClick={() => go(todayBogota())} className={buttonClass('outline', '!py-2.5')}>
          Hoy
        </button>
        <button type="button" aria-label="Día siguiente" onClick={() => go(addDays(date, 1))} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-white">
          <ChevronRight size={18} />
        </button>
        <input
          type="date"
          aria-label="Ir a una fecha"
          value={date}
          onChange={(e) => e.target.value && go(e.target.value)}
          className="h-11 rounded-full border border-line-strong bg-white px-4"
        />
        <span className="ml-auto text-[14px] text-muted">{rows.filter((r) => r.status !== 'cancelled').length} citas</span>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Sin citas este día" text="Crea una con el botón “Nueva cita”." />
      ) : (
        <ul className="grid gap-3">
          {rows.map((a) => (
            <AppointmentCard key={a.id} a={a} />
          ))}
        </ul>
      )}

      {creating && <NewAppointmentDialog onClose={() => setCreating(false)} date={date} />}
    </>
  )
}

function AppointmentCard({ a }: { a: Appt }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const [note, setNote] = useState(a.internalNote ?? '')
  const [depositMethod, setDepositMethod] = useState('nequi')

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key)
    setError(null)
    try {
      await fn()
      await router.invalidate()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setBusy(null)
    }
  }

  const due = Math.max(0, (a.priceCop ?? 0) - a.paidCop)
  const muted = a.status === 'cancelled' || a.status === 'no_show'

  return (
    <li>
      <Card className={`!p-0 ${muted ? 'opacity-60' : ''}`}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-4 p-5 text-left">
          <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: a.staffColor ?? '#D91F3A' }} aria-hidden="true" />
          <span className="w-[104px] shrink-0">
            <span className="block whitespace-nowrap font-display text-lg">{fmt.time(a.startsAt)}</span>
            <span className="text-[12px] text-muted">{fmt.time(a.endsAt)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{a.clientName}</span>
            <span className="block truncate text-[14px] text-wine-soft">
              {a.serviceName}
              {a.resourceName ? ` · ${a.resourceName}` : ''}
            </span>
          </span>
          <span className="hidden flex-col items-end gap-1.5 sm:flex">
            <Badge tone={statusTone[a.status]}>{statusLabels[a.status]}</Badge>
            {a.depositStatus === 'to_verify' && <Badge tone="amber">Abono por verificar</Badge>}
            {!a.serviceIsPublic && <Badge>Interno</Badge>}
          </span>
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="grid gap-5 border-t border-line p-5 md:grid-cols-2">
                <div className="grid content-start gap-4">
                  <Select
                    label="Estado"
                    value={a.status}
                    options={statusOptions}
                    loading={busy === 'status'}
                    onChange={(v) => run('status', () => setAppointmentStatus({ data: { id: a.id, status: v as Appt['status'] } }))}
                  />
                  <dl className="grid grid-cols-2 gap-3 text-[14px]">
                    <div>
                      <dt className="text-muted">Precio</dt>
                      <dd className="font-semibold">{a.priceCop != null ? formatCop(a.priceCop) : 'Sin precio'}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Pagado</dt>
                      <dd className="font-semibold">{formatCop(a.paidCop)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Código</dt>
                      <dd>{a.code}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Origen</dt>
                      <dd className="capitalize">{a.channel === 'web' ? 'Web' : a.channel}</dd>
                    </div>
                  </dl>
                  {a.clientNote && <p className="rounded-2xl bg-cherry-soft p-3 text-[14px]">“{a.clientNote}”</p>}
                </div>

                <div className="grid content-start gap-4">
                  {a.depositCop > 0 && a.depositStatus !== 'verified' && (
                    <div className="rounded-2xl border border-line p-4">
                      <p className="font-semibold">Abono de {formatCop(a.depositCop)}</p>
                      {a.depositProofKey ? (
                        <a href={`/api/panel/proof/${a.id}`} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold text-cherry">
                          <FileText size={15} /> Ver comprobante
                        </a>
                      ) : (
                        <p className="mt-1 text-[14px] text-muted">Aún no sube comprobante.</p>
                      )}
                      <div className="mt-3 grid gap-3">
                        <Select label="Recibido por" value={depositMethod} options={methodOptions} onChange={setDepositMethod} />
                        <Button
                          variant="outline"
                          loading={busy === 'deposit'}
                          onClick={() => run('deposit', () => verifyDeposit({ data: { id: a.id, method: depositMethod as never } }))}
                        >
                          Verificar abono y confirmar
                        </Button>
                      </div>
                    </div>
                  )}
                  <TextArea label="Nota interna" value={note} onChange={(e) => setNote(e.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" loading={busy === 'note'} onClick={() => run('note', () => saveInternalNote({ data: { id: a.id, note } }))}>
                      Guardar nota
                    </Button>
                    {!muted && a.status !== 'completed' && (
                      <Button onClick={() => setPaying(true)}>Cobrar{due > 0 ? ` ${formatCop(due)}` : ''}</Button>
                    )}
                    <a
                      href={whatsappLink(`Hola ${a.clientName.split(' ')[0]}, `, a.clientPhone)}
                      target="_blank"
                      rel="noopener"
                      className={buttonClass('ghost')}
                    >
                      <MessageCircle size={17} /> WhatsApp
                    </a>
                  </div>
                  {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      {paying && <PaymentDialog onClose={() => setPaying(false)} appointmentId={a.id} suggested={due} />}
    </li>
  )
}

function PaymentDialog({ onClose, appointmentId, suggested }: { onClose: () => void; appointmentId: string; suggested: number }) {
  const router = useRouter()
  const [amount, setAmount] = useState(String(suggested || ''))
  const [method, setMethod] = useState('cash')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const value = Number(amount.replace(/\D/g, ''))
    if (!value) return setError('Escribe el valor')
    setBusy(true)
    setError(null)
    try {
      await registerPayment({ data: { appointmentId, amountCop: value, method: method as never, complete: true } })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title="Registrar pago">
      <div className="grid gap-5">
        <TextField label="Valor (COP)" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Select label="Medio de pago" value={method} options={methodOptions} onChange={setMethod} />
        <p className="text-[14px] text-muted">La cita queda como realizada, se descuentan los insumos y se programa el recordatorio de retoque.</p>
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Registrar pago
        </Button>
      </div>
    </Dialog>
  )
}

function NewAppointmentDialog({ onClose, date: initialDate }: { onClose: () => void; date: string }) {
  const router = useRouter()
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [date, setDate] = useState(initialDate)
  const [startsAt, setStartsAt] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [clientId, setClientId] = useState<string | null>(null)
  const [newClient, setNewClient] = useState({ fullName: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debouncedQuery = useDebounced(query.trim())

  const options = useQuery({ queryKey: ['panel-booking-options'], queryFn: () => getPanelBookingOptions() }).data ?? null
  const slotsQuery = useQuery({
    queryKey: ['panel-slots', serviceId, date],
    queryFn: () => getPanelSlots({ data: { serviceId: serviceId!, date } }),
    enabled: !!serviceId && !!date,
    staleTime: 0,
  })
  const slots = slotsQuery.data ?? null
  const matches =
    useQuery({
      queryKey: ['client-search', debouncedQuery],
      queryFn: () => searchClients({ data: { q: debouncedQuery } }),
      enabled: debouncedQuery.length >= 2 && !clientId,
    }).data ?? []

  async function save() {
    if (!serviceId || !startsAt) return setError('Elige servicio, día y hora')
    if (!clientId && (newClient.fullName.trim().length < 3 || newClient.phone.replace(/\D/g, '').length < 10))
      return setError('Elige una clienta o escribe nombre y celular de una nueva')
    setBusy(true)
    setError(null)
    try {
      await createPanelAppointment({
        data: { serviceId, startsAt, clientId: clientId ?? undefined, newClient: clientId ? undefined : newClient },
      })
      await router.invalidate()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title="Nueva cita" wide>
      <div className="grid gap-6">
        <Select
          label="Servicio"
          value={serviceId}
          loading={!options}
          options={(options?.services ?? []).map((s) => ({
            value: s.id,
            label: s.name,
            hint: `${s.durationMin} min${s.isPublic ? '' : ' · interno'}${s.priceCop ? ` · ${formatCop(s.priceCop)}` : ''}`,
          }))}
          onChange={(v) => {
            setServiceId(v)
            setStartsAt(null)
          }}
        />
        <TextField
          label="Día"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            setStartsAt(null)
          }}
        />
        {serviceId && (
          <div>
            <p className="mb-2 text-[14px] font-semibold">Hora</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-busy={!slots}>
              {!slots ? (
                <>
                  <LoadingStatus />
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-11 rounded-full" />
                  ))}
                </>
              ) : slots.length === 0 ? (
                <p className="col-span-full text-[14px] text-muted">No hay horarios libres ese día.</p>
              ) : (
                slots.map((s) => (
                  <button
                    key={s.startsAt}
                    type="button"
                    aria-pressed={s.startsAt === startsAt}
                    onClick={() => setStartsAt(s.startsAt)}
                    className={`h-11 rounded-full border text-[14px] ${s.startsAt === startsAt ? 'border-cherry bg-cherry-soft font-semibold text-cherry' : 'border-line-strong'}`}
                  >
                    {minutesLabel(s.minutes)}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
        <div>
          <TextField
            label="Clienta"
            placeholder="Busca por nombre o celular"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setClientId(null)
            }}
          />
          {matches.length > 0 && !clientId && (
            <ul className="mt-2 overflow-hidden rounded-2xl border border-line">
              {matches.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setClientId(m.id)
                      setQuery(m.fullName)
                    }}
                    className="flex w-full justify-between px-4 py-3 text-left hover:bg-cherry-soft"
                  >
                    <span>{m.fullName}</span>
                    <span className="text-muted">{m.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!clientId && (
            <div className="mt-4 grid gap-4 rounded-2xl bg-cherry-soft p-4 sm:grid-cols-2">
              <p className="text-[14px] font-semibold sm:col-span-2">¿Es nueva? Escribe sus datos</p>
              <TextField label="Nombre" value={newClient.fullName} onChange={(e) => setNewClient((c) => ({ ...c, fullName: e.target.value }))} />
              <TextField label="Celular" inputMode="tel" value={newClient.phone} onChange={(e) => setNewClient((c) => ({ ...c, phone: e.target.value }))} />
            </div>
          )}
        </div>
        {error && <p role="alert" className="text-[14px] text-cherry">{error}</p>}
        <Button loading={busy} onClick={save}>
          Agendar cita
        </Button>
      </div>
    </Dialog>
  )
}
