import { HeadContent, Link, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import { SiteFooter } from '#/components/SiteFooter'
import { SiteHeader } from '#/components/SiteHeader'
import { buttonClass } from '#/components/Button'
import { ConnectionStatus } from '#/components/ConnectionStatus'
import { localBusinessJsonLd, seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { defaultWhatsappMessage, whatsappLink } from '#/lib/whatsapp'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => {
    const base = seo({ title: `${site.name} · Centro estético en Armenia, Quindío` })
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        ...base.meta,
      ],
      links: [
        { rel: 'stylesheet', href: appCss },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
      scripts: [
        { type: 'application/ld+json', children: JSON.stringify(localBusinessJsonLd) },
      ],
    }
  },
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function RootDocument({ children }: { children: ReactNode }) {
  // The owner panel has its own chrome: no public header/footer there.
  const inPanel = useRouterState({ select: (s) => s.location.pathname.startsWith('/panel') })
  return (
    <html lang="es-CO">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-white">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-wine focus:px-5 focus:py-3 focus:text-white"
        >
          Saltar al contenido
        </a>
        <MotionConfig reducedMotion="user">
          {inPanel ? (
            children
          ) : (
            <>
              <SiteHeader />
              <main id="contenido">{children}</main>
              <SiteFooter />
            </>
          )}
          <ConnectionStatus />
        </MotionConfig>
        <Scripts />
      </body>
    </html>
  )
}

function NotFound() {
  return (
    <section className="container-site flex min-h-[60vh] flex-col items-start justify-center py-24">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-4 font-display text-5xl leading-tight md:text-6xl">
        Esta página no <span className="text-cherry">existe.</span>
      </h1>
      <p className="mt-5 max-w-md text-lg text-wine-soft">
        Puede que el enlace haya cambiado. Vuelve al inicio o escríbenos y te ayudamos.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className={buttonClass('primary')}>
          Volver al inicio
        </Link>
        <a href={whatsappLink(defaultWhatsappMessage)} className={buttonClass('outline')}>
          Escribir por WhatsApp
        </a>
      </div>
    </section>
  )
}
