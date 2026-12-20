import { Link, createFileRoute } from '@tanstack/react-router'
import { BeforeAfter } from '#/components/BeforeAfter'
import { buttonClass } from '#/components/Button'
import { Reveal } from '#/components/Reveal'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { defaultWhatsappMessage, whatsappLink } from '#/lib/whatsapp'
import { getGallery } from '#/server/gallery'

export const Route = createFileRoute('/resultados')({
  loader: () => getGallery(),
  head: () =>
    seo({
      title: `Resultados reales: antes y después · ${site.name}`,
      description: 'Fotos reales de antes y después de pestañas, cejas, estética facial, bronceado y depilación láser en Armenia, Quindío. Publicadas con autorización de cada clienta.',
      path: '/resultados',
    }),
  component: ResultsPage,
})

function ResultsPage() {
  const items = Route.useLoaderData()
  const services = [...new Set(items.map((i) => i.serviceName))]
  return (
    <>
      <section className="container-site pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Resultados</p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.04] md:text-[72px]">
          Clientas reales, <span className="text-cherry">sin filtros.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-wine-soft">
          Desliza cada foto para comparar el antes y el después. Todas se publican con autorización firmada de la clienta y sin su nombre.
        </p>
        {services.length > 1 && (
          <ul aria-label="Servicios en esta galería" className="mt-8 flex flex-wrap gap-2">
            {services.map((s) => (
              <li key={s} className="rounded-full border border-line-strong px-4 py-2 text-[14px]">
                {s}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="container-site pb-24">
        {items.length === 0 ? (
          <div className="grid gap-6 rounded-[28px] bg-cherry-soft p-8 md:grid-cols-[1.2fr_1fr] md:items-center md:p-12">
            <div>
              <h2 className="font-display text-3xl">Muy pronto, nuestra galería.</h2>
              <p className="mt-3 text-wine-soft">Mientras tanto, mira el trabajo diario en Instagram o escríbenos y te mostramos resultados del servicio que te interesa.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={`https://www.instagram.com/${site.instagram}/`} target="_blank" rel="noopener" className={buttonClass('primary')}>
                  Ver Instagram
                </a>
                <a href={whatsappLink(defaultWhatsappMessage)} className={buttonClass('outline')}>
                  Escribir por WhatsApp
                </a>
              </div>
            </div>
            <BeforeAfter label="Ejemplo de comparación" />
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2">
            {items.map((it, i) => (
              <Reveal as="li" key={it.id} delay={(i % 2) * 0.08}>
                {it.before && it.after ? (
                  <BeforeAfter label={it.serviceName} before={it.before} after={it.after} />
                ) : (
                  <img src={(it.after ?? it.before)!} alt={`Resultado de ${it.serviceName}`} loading="lazy" className="aspect-[4/5] w-full rounded-[24px] object-cover sm:aspect-[8/5]" />
                )}
                <p className="mt-3 flex items-center justify-between gap-3">
                  <span className="font-semibold">{it.serviceName}</span>
                  <Link to="/servicios/$slug" params={{ slug: it.serviceSlug }} className="text-[15px] text-cherry underline-offset-4 hover:underline">
                    Ver servicio
                  </Link>
                </p>
              </Reveal>
            ))}
          </ul>
        )}
        <div className="mt-14 flex justify-center">
          <Link to="/reservar" className={buttonClass('primary')}>
            Reservar mi cita
          </Link>
        </div>
      </section>
    </>
  )
}
