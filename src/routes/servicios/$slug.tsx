import { Link, createFileRoute } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { buttonClass } from '#/components/Button'
import { PhotoSlot } from '#/components/PhotoSlot'
import { Reveal } from '#/components/Reveal'
import { formatDuration, priceLabel } from '#/lib/format'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { whatsappLink } from '#/lib/whatsapp'
import { getPublicService } from '#/server/catalog'

export const Route = createFileRoute('/servicios/$slug')({
  loader: ({ params }) => getPublicService({ data: { slug: params.slug } }),
  head: ({ loaderData }) =>
    loaderData
      ? seo({
          title: `${loaderData.name} en Armenia · ${site.name}`,
          description: `${loaderData.shortDescription} ${loaderData.description ?? ''}`.trim().slice(0, 158),
          path: `/servicios/${loaderData.slug}`,
        })
      : {},
  component: ServicePage,
})

function ServicePage() {
  const s = Route.useLoaderData()
  const faq = s.faq ?? []
  return (
    <>
      <section className="container-site grid gap-12 pb-20 pt-10 lg:grid-cols-2 lg:gap-16 lg:pt-16">
        <Reveal>
          <PhotoSlot
            label={s.name}
            src={s.imageKey ? `/media/${s.imageKey}` : null}
            className="aspect-[4/5] w-full rounded-[28px]"
            priority
          />
        </Reveal>
        <Reveal delay={0.1} className="lg:pt-8">
          <Link to="/servicios" hash={s.categorySlug} className="eyebrow hover:underline">
            {s.categoryName}
          </Link>
          <h1 className="mt-4 font-display text-5xl leading-[1.04] md:text-[64px]">{s.name}</h1>
          <p className="mt-5 text-xl leading-relaxed text-wine-soft">{s.shortDescription}</p>
          {s.description && <p className="mt-4 text-[17px] leading-relaxed text-wine-soft">{s.description}</p>}
          <dl className="mt-9 grid grid-cols-2 border-y border-line">
            <div className="py-5 pr-4">
              <dt className="text-[13px] text-muted">Precio</dt>
              <dd className="mt-1 font-display text-2xl">{priceLabel(s.priceCop, s.isPriceFrom)}</dd>
            </div>
            <div className="border-l border-line py-5 pl-5">
              <dt className="text-[13px] text-muted">Duración</dt>
              <dd className="mt-1 font-display text-2xl">{formatDuration(s.durationMin)}</dd>
            </div>
          </dl>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link
              to="/reservar"
              search={{ servicio: s.slug }}
              className={buttonClass('primary', 'px-8 py-4 text-base')}
            >
              Reservar {s.name.toLowerCase()}
            </Link>
            <a
              href={whatsappLink(`Hola Natalia, quiero información sobre ${s.name}.`)}
              className={buttonClass('ghost', '!px-0')}
            >
              Preguntar por WhatsApp
            </a>
          </div>
        </Reveal>
      </section>

      {faq.length > 0 && (
        <section className="border-t border-line">
          <div className="container-site max-w-3xl py-20">
            <h2 className="font-display text-4xl">Preguntas frecuentes</h2>
            <div className="mt-8 divide-y divide-line border-y border-line">
              {faq.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faq.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              }),
            }}
          />
        </section>
      )}
    </>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-6 py-5 text-left text-lg font-semibold"
      >
        {q}
        <Plus
          size={20}
          className={`shrink-0 text-cherry transition-transform duration-300 ${open ? 'rotate-45' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.p
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden text-[16px] leading-relaxed text-wine-soft"
          >
            <span className="block pb-5">{a}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
