import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '#/components/Button'
import { TextArea, TextField } from '#/components/Field'
import { SlotPicker } from '#/components/booking/SlotPicker'
import { formatCop, formatDuration, priceLabel } from '#/lib/format'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { fmt } from '#/lib/time'
import { createBooking, getBookingSetup } from '#/server/booking'

export const Route = createFileRoute('/reservar')({
  validateSearch: z.object({ servicio: z.string().optional() }),
  loader: () => getBookingSetup(),
  head: () =>
    seo({
      title: `Reservar cita · ${site.name}`,
      description:
        'Reserva tu cita en línea en Rostros Perfectos AXM, Armenia: elige el servicio, el día y la hora disponibles.',
      path: '/reservar',
    }),
  component: BookingPage,
})

const steps = ['Servicio', 'Día y hora', 'Tus datos'] as const

function BookingPage() {
  const setup = Route.useLoaderData()
  const { servicio } = Route.useSearch()
  const navigate = useNavigate()
  const preselected = setup.services.find((s) => s.slug === servicio)

  const [step, setStep] = useState(preselected ? 1 : 0)
  const [serviceId, setServiceId] = useState<string | null>(preselected?.id ?? null)
  const [startsAt, setStartsAt] = useState<number | null>(null)
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', note: '', acceptsPolicy: false, website: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const service = setup.services.find((s) => s.id === serviceId)
  const set = (k: keyof typeof form) => (v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  async function submit() {
    if (!serviceId || !startsAt) return
    const next: Record<string, string> = {}
    if (form.fullName.trim().length < 3) next.fullName = 'Escribe tu nombre completo'
    if (form.phone.replace(/\D/g, '').length < 10) next.phone = 'Escribe un celular válido'
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Correo no válido'
    if (!form.acceptsPolicy) next.acceptsPolicy = 'Debes aceptar la política para continuar'
    setErrors(next)
    if (Object.keys(next).length) return

    setSubmitting(true)
    try {
      const res = await createBooking({
        data: { serviceId, startsAt, ...form, acceptsPolicy: true },
      })
      await navigate({ to: '/cita/$token', params: { token: res.manageToken }, search: { nueva: true } })
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'No pudimos agendar. Intenta de nuevo.' })
      setSubmitting(false)
    }
  }

  return (
    <section className="container-site grid gap-10 pb-24 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div className="min-w-0">
        <p className="eyebrow">Reserva en línea</p>
        <h1 className="mt-3 font-display text-4xl md:text-[56px] md:leading-[1.05]">
          Tu cita <span className="text-cherry">en un minuto.</span>
        </h1>

        <ol className="mt-8 flex gap-2" aria-label="Pasos">
          {steps.map((label, i) => (
            <li key={label} className="flex-1">
              <span
                className={`block h-1 rounded-full transition-colors duration-500 ${i <= step ? 'bg-cherry' : 'bg-line'}`}
              />
              <span className={`mt-2 block text-[13px] ${i === step ? 'font-semibold text-wine' : 'text-muted'}`}>
                {i + 1}. {label}
              </span>
            </li>
          ))}
        </ol>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            className="mt-10"
          >
            {step === 0 && (
              <div role="radiogroup" aria-label="Servicio" className="grid gap-3 sm:grid-cols-2">
                {setup.services.map((s) => {
                  const active = s.id === serviceId
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setServiceId(s.id)
                        setStartsAt(null)
                        setStep(1)
                      }}
                      className={`flex flex-col items-start rounded-2xl border p-5 text-left transition-colors ${
                        active ? 'border-cherry bg-cherry-soft' : 'border-line-strong hover:border-cherry'
                      }`}
                    >
                      <span className="text-[12px] tracking-wider text-muted">{s.categoryName.toUpperCase()}</span>
                      <span className="mt-1 font-display text-xl">{s.name}</span>
                      <span className="mt-1 text-[14px] text-wine-soft">{s.shortDescription}</span>
                      <span className="mt-3 flex w-full justify-between text-[14px]">
                        <span className="font-semibold">{priceLabel(s.priceCop, s.isPriceFrom)}</span>
                        <span className="text-muted">{formatDuration(s.durationMin)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {step === 1 && serviceId && (
              <div>
                <SlotPicker
                  serviceId={serviceId}
                  today={setup.today}
                  maxDaysAhead={setup.maxDaysAhead}
                  value={startsAt}
                  onChange={setStartsAt}
                />
                <div className="mt-10 flex flex-wrap items-center gap-4">
                  <Button disabled={!startsAt} onClick={() => setStep(2)}>
                    Continuar
                  </Button>
                  <button type="button" onClick={() => setStep(0)} className="inline-flex min-h-11 items-center gap-2 text-wine-soft">
                    <ArrowLeft size={16} /> Cambiar servicio
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  void submit()
                }}
                className="grid gap-5"
              >
                <TextField
                  label="Nombre completo"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => set('fullName')(e.target.value)}
                  error={errors.fullName}
                />
                <TextField
                  label="Celular (WhatsApp)"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="314 000 0000"
                  value={form.phone}
                  onChange={(e) => set('phone')(e.target.value)}
                  error={errors.phone}
                  hint="Te confirmamos y recordamos la cita por aquí."
                />
                <TextField
                  label="Correo (opcional)"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => set('email')(e.target.value)}
                  error={errors.email}
                />
                <TextArea
                  label="¿Algo que debamos saber? (opcional)"
                  value={form.note}
                  onChange={(e) => set('note')(e.target.value)}
                />
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="absolute -left-[9999px]"
                  value={form.website}
                  onChange={(e) => set('website')(e.target.value)}
                />
                <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-relaxed">
                  <input
                    type="checkbox"
                    checked={form.acceptsPolicy}
                    onChange={(e) => set('acceptsPolicy')(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-cherry ${
                      form.acceptsPolicy ? 'border-cherry bg-cherry text-white' : 'border-line-strong bg-white'
                    }`}
                  >
                    {form.acceptsPolicy && <Check size={15} strokeWidth={3} />}
                  </span>
                  <span>
                    Acepto la política de citas
                    {setup.deposit.enabled && setup.deposit.policy ? `: ${setup.deposit.policy}` : '.'}
                  </span>
                </label>
                {errors.acceptsPolicy && <p className="-mt-3 text-[13px] text-cherry">{errors.acceptsPolicy}</p>}
                {errors.form && (
                  <p role="alert" className="rounded-2xl bg-cherry-soft p-4 text-cherry">
                    {errors.form}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4">
                  <Button type="submit" loading={submitting} className="px-8 py-4 text-base">
                    Confirmar mi cita
                  </Button>
                  <button type="button" onClick={() => setStep(1)} className="inline-flex min-h-11 items-center gap-2 text-wine-soft">
                    <ArrowLeft size={16} /> Cambiar hora
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <aside className="h-fit rounded-[28px] border border-line p-7 lg:sticky lg:top-28" aria-label="Resumen">
        <p className="eyebrow">Tu cita</p>
        {service ? (
          <dl className="mt-5 grid gap-4 text-[15px]">
            <div>
              <dt className="text-muted">Servicio</dt>
              <dd className="font-display text-2xl">{service.name}</dd>
            </div>
            <div>
              <dt className="text-muted">Día y hora</dt>
              <dd className="font-semibold">
                {startsAt ? `${fmt.long(startsAt)}, ${fmt.time(startsAt)}` : 'Por elegir'}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-4">
              <dt className="text-muted">Precio</dt>
              <dd className="font-semibold">{priceLabel(service.priceCop, service.isPriceFrom)}</dd>
            </div>
            {setup.deposit.enabled && service.depositCop > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Abono para separar</dt>
                <dd className="font-semibold text-cherry">{formatCop(service.depositCop)}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="mt-4 text-wine-soft">Elige un servicio para empezar.</p>
        )}
      </aside>
    </section>
  )
}
