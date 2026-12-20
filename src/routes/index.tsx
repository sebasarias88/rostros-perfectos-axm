import { Link, createFileRoute } from '@tanstack/react-router'
import { BeforeAfter } from '#/components/BeforeAfter'
import { buttonClass } from '#/components/Button'
import { PhotoSlot } from '#/components/PhotoSlot'
import { Reveal } from '#/components/Reveal'
import { formatDuration, priceLabel } from '#/lib/format'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { whatsappLink } from '#/lib/whatsapp'
import { getPublicCourses, getPublicServices } from '#/server/catalog'
import { getGallery } from '#/server/gallery'

const featuredSlugs = ['pestanas-efecto-aura', 'cejas-en-henna', 'bronceado-brasilero', 'depilacion-laser']

export const Route = createFileRoute('/')({
  loader: async () => {
    const [services, courses, gallery] = await Promise.all([getPublicServices(), getPublicCourses(), getGallery()])
    const featured = featuredSlugs
      .map((slug) => services.find((s) => s.slug === slug))
      .filter((s) => s !== undefined)
    const highlight = gallery.find((g) => g.before && g.after) ?? null
    return { featured: featured.length ? featured : services.slice(0, 4), courses, highlight }
  },
  head: () => seo({ title: `${site.name} · Centro estético en Armenia, Quindío` }),
  component: Home,
})

const promises = [
  { title: 'A tu medida', text: 'Diseño según tus facciones' },
  { title: 'Sin olvidos', text: 'Recordatorio por WhatsApp' },
  { title: 'Alta gama', text: 'Productos de alta calidad' },
]

const steps = [
  { title: 'Reservas en línea', text: 'Servicio, día y hora desde tu celular.' },
  { title: 'Te recordamos', text: 'Un día antes, por WhatsApp.' },
  { title: 'Diseñamos contigo', text: 'Analizamos tu rostro antes de empezar.' },
  { title: 'Tu retoque a tiempo', text: 'Te avisamos cuándo volver.' },
]

function Home() {
  const { featured, courses, highlight } = Route.useLoaderData()
  return (
    <>
      {/* Hero */}
      <section className="container-site grid items-center gap-12 pb-20 pt-10 md:pt-16 lg:grid-cols-2 lg:gap-16 lg:pb-28">
        <div className="animate-[rise_0.9s_var(--ease-out-soft)_both]">
          <p className="eyebrow">Centro estético · Armenia, Quindío</p>
          <h1 className="mt-6 font-display text-[44px] leading-[1.04] sm:text-6xl lg:text-[80px]">
            Belleza precisa,
            <br />
            resultados que{' '}
            <span className="relative text-cherry">
              brillan.
              <span
                aria-hidden="true"
                className="absolute left-[10%] top-[24%] h-[9%] w-[20%] -rotate-[8deg] rounded-full bg-white motion-safe:animate-[gloss-shine_4s_ease-in-out_infinite]"
              />
            </span>
          </h1>
          <p className="mt-7 max-w-[480px] text-lg leading-relaxed text-wine-soft">
            Pestañas, cejas, estética facial y cuerpo. Cada servicio empieza por entender tu rostro y
            termina cuando te ves como tú, en tu mejor versión.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-6">
            <Link to="/reservar" className={buttonClass('primary', 'px-8 py-4 text-base')}>
              Agendar mi cita
            </Link>
            <Link to="/servicios" className={buttonClass('ghost', '!px-0')}>
              Ver servicios
            </Link>
          </div>
          <dl className="mt-14 grid grid-cols-3 border-t border-line">
            {promises.map((p, i) => (
              <div key={p.title} className={`pt-5 ${i ? 'border-l border-line pl-4 sm:pl-5' : 'pr-4'}`}>
                <dt className="font-display text-base sm:text-xl">{p.title}</dt>
                <dd className="mt-1.5 text-[13px] leading-snug text-muted sm:text-sm">{p.text}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative animate-[rise_0.9s_0.15s_var(--ease-out-soft)_both]">
          <PhotoSlot
            label="Foto principal · clienta de perfil"
            className="aspect-[4/5] w-full rounded-[28px]"
            priority
          />
          <div className="absolute -left-3 bottom-8 flex items-center gap-3.5 rounded-2xl border border-line bg-white px-5 py-4 shadow-[0_20px_40px_-24px_rgba(58,10,22,0.35)] sm:-left-7">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-cherry" />
            <span className="text-sm leading-snug">
              <b className="font-semibold">Agenda abierta</b>
              <br />
              <span className="text-muted">Reserva en línea las 24 horas</span>
            </span>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="border-t border-line">
        <div className="container-site py-24">
          <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Servicios</p>
              <h2 className="mt-3.5 font-display text-4xl md:text-[56px] md:leading-[1.05]">
                Lo que hacemos por ti
              </h2>
            </div>
            <p className="max-w-[400px] text-[17px] leading-relaxed text-wine-soft">
              Elige un servicio para ver precio, duración y los horarios libres de esta semana.
            </p>
          </Reveal>
          <ul className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((s, i) => (
              <Reveal as="li" key={s.slug} delay={i * 0.08}>
                <Link
                  to="/servicios/$slug"
                  params={{ slug: s.slug }}
                  className="group flex flex-col gap-3.5"
                  aria-label={`${s.name}: ver detalle`}
                >
                  <div className="relative overflow-hidden rounded-[20px]">
                    <PhotoSlot
                      label={s.name}
                      src={s.imageKey ? `/media/${s.imageKey}` : null}
                      className="aspect-[3/4] w-full transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    {s.isNew && (
                      <span className="absolute left-3.5 top-3.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold tracking-wider text-cherry">
                        NUEVO
                      </span>
                    )}
                  </div>
                  <span className="font-display text-[26px] leading-tight">{s.name}</span>
                  <span className="text-[15px] leading-normal text-wine-soft">{s.shortDescription}</span>
                  <span className="flex items-center justify-between text-[14px] text-muted">
                    <span>{priceLabel(s.priceCop, s.isPriceFrom)}</span>
                    <span>{formatDuration(s.durationMin)}</span>
                  </span>
                  <span className="text-[15px] font-semibold text-cherry transition-transform group-hover:translate-x-1">
                    Ver y reservar →
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Results */}
      <section id="resultados" className="scroll-mt-20 bg-cherry-soft">
        <div className="container-site grid items-center gap-12 py-24 lg:grid-cols-[1fr_2fr]">
          <Reveal>
            <p className="eyebrow">Resultados</p>
            <h2 className="mt-3.5 font-display text-4xl md:text-[52px] md:leading-[1.05]">
              Clientas reales,
              <br />
              sin filtros.
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-wine-soft">
              Desliza para comparar. Todas las fotos se toman en el estudio, con la misma luz.
            </p>
            <Link to="/resultados" className={buttonClass('outline', 'mt-8')}>
              Ver todos los resultados
            </Link>
          </Reveal>
          <Reveal delay={0.1}>
            <BeforeAfter
              label={highlight ? highlight.serviceName : 'Resultado de pestañas'}
              before={highlight?.before}
              after={highlight?.after}
            />
          </Reveal>
        </div>
      </section>

      {/* Visit steps */}
      <section id="tu-visita" className="container-site scroll-mt-20 py-24">
        <Reveal>
          <p className="eyebrow">Tu visita</p>
          <h2 className="mt-3.5 font-display text-4xl md:text-[52px]">Así de simple</h2>
        </Reveal>
        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 0.08} className="border-t-[1.5px] border-wine pt-6">
              <p className="font-display text-4xl text-cherry">{String(i + 1).padStart(2, '0')}</p>
              <p className="mt-3 text-lg font-semibold">{step.title}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-wine-soft">{step.text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Academy */}
      {courses.length > 0 && (
        <section id="academia" className="scroll-mt-20 border-t border-line">
          <div className="container-site grid items-center gap-12 py-24 lg:grid-cols-2">
            <Reveal>
              <PhotoSlot label="Clase con alumna en práctica" className="aspect-[5/4] w-full rounded-[28px]" />
            </Reveal>
            <Reveal delay={0.1}>
              <p className="eyebrow">Academia</p>
              <h2 className="mt-3.5 font-display text-4xl md:text-[52px] md:leading-[1.05]">
                Aprende con nosotras
              </h2>
              <ul className="mt-8 divide-y divide-line border-y border-line">
                {courses.map((c) => (
                  <li key={c.slug} className="py-5">
                    <p className="font-display text-2xl">{c.name}</p>
                    <p className="mt-1.5 text-[15px] text-wine-soft">
                      {c.shortDescription} · {c.durationDays} {c.durationDays === 1 ? 'día' : 'días'}
                      {c.includesKit ? ' · Incluye kit' : ''}
                    </p>
                  </li>
                ))}
              </ul>
              <a
                href={whatsappLink(
                  `Hola Natalia, quiero información del curso: ${courses[0]?.name ?? 'Academia'}.`,
                )}
                className={buttonClass('outline', 'mt-8')}
              >
                Pedir información
              </a>
            </Reveal>
          </div>
        </section>
      )}

      {/* Booking CTA */}
      <section className="container-site pb-28">
        <Reveal className="grid items-center gap-10 rounded-[32px] border border-line p-8 md:p-14 lg:grid-cols-[5fr_7fr]">
          <h2 className="font-display text-4xl leading-[1.04] md:text-[56px]">
            Reserva tu cita
            <br />
            <span className="text-cherry">en un minuto.</span>
          </h2>
          <div>
            <p className="text-[17px] leading-relaxed text-wine-soft">
              Elige el servicio, el día y la hora. Te confirmamos por WhatsApp y, si necesitas
              cambiarla, lo haces desde el mismo enlace.
            </p>
            <Link to="/reservar" className={buttonClass('primary', 'mt-7 px-8 py-4 text-base')}>
              Ver horarios disponibles
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  )
}
