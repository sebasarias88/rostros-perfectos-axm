import { Link, createFileRoute } from '@tanstack/react-router'
import { PhotoSlot } from '#/components/PhotoSlot'
import { Reveal } from '#/components/Reveal'
import { formatDuration, priceLabel } from '#/lib/format'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { getPublicServices } from '#/server/catalog'
import type { PublicService } from '#/server/catalog'

export const Route = createFileRoute('/servicios/')({
  loader: () => getPublicServices(),
  head: () =>
    seo({
      title: `Servicios de estética en Armenia · ${site.name}`,
      description:
        'Extensiones de pestañas, cejas en henna, limpieza facial, bronceado brasilero y depilación láser en Armenia, Quindío. Precios, duración y reserva en línea.',
      path: '/servicios',
    }),
  component: ServicesPage,
})

function ServicesPage() {
  const services = Route.useLoaderData()
  const groups = services.reduce<{ name: string; slug: string; items: PublicService[] }[]>((acc, s) => {
    const g = acc.find((x) => x.slug === s.categorySlug)
    if (g) g.items.push(s)
    else acc.push({ name: s.categoryName, slug: s.categorySlug, items: [s] })
    return acc
  }, [])

  return (
    <>
      <section className="container-site pb-10 pt-14 md:pt-20">
        <p className="eyebrow">Servicios</p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.04] md:text-[72px]">
          Todo lo que hacemos <span className="text-cherry">por ti.</span>
        </h1>
        <nav aria-label="Categorías" className="mt-10 flex flex-wrap gap-2">
          {groups.map((g) => (
            <a
              key={g.slug}
              href={`#${g.slug}`}
              className="rounded-full border border-line-strong px-5 py-2.5 text-[15px] transition-colors hover:border-cherry hover:text-cherry"
            >
              {g.name}
            </a>
          ))}
        </nav>
      </section>

      {groups.map((g) => (
        <section key={g.slug} id={g.slug} className="scroll-mt-24 border-t border-line">
          <div className="container-site py-16">
            <h2 className="font-display text-4xl">{g.name}</h2>
            <ul className="mt-8 divide-y divide-line">
              {g.items.map((s, i) => (
                <Reveal as="li" key={s.slug} delay={i * 0.05}>
                  <Link
                    to="/servicios/$slug"
                    params={{ slug: s.slug }}
                    className="group grid items-center gap-5 py-6 sm:grid-cols-[120px_1fr_auto]"
                  >
                    <PhotoSlot
                      label={s.name}
                      src={s.imageKey ? `/media/${s.imageKey}` : null}
                      className="hidden aspect-square w-[120px] rounded-2xl sm:flex"
                    />
                    <span>
                      <span className="flex items-center gap-3">
                        <span className="font-display text-2xl transition-colors group-hover:text-cherry">
                          {s.name}
                        </span>
                        {s.isNew && (
                          <span className="rounded-full bg-cherry-soft px-2.5 py-1 text-[11px] font-semibold tracking-wider text-cherry">
                            NUEVO
                          </span>
                        )}
                      </span>
                      <span className="mt-1.5 block text-[15px] text-wine-soft">{s.shortDescription}</span>
                    </span>
                    <span className="flex items-center gap-6 text-[15px] sm:flex-col sm:items-end sm:gap-1">
                      <span className="font-semibold">{priceLabel(s.priceCop, s.isPriceFrom)}</span>
                      <span className="text-muted">{formatDuration(s.durationMin)}</span>
                    </span>
                  </Link>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </>
  )
}
