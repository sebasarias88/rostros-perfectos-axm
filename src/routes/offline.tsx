import { createFileRoute } from '@tanstack/react-router'
import { LipMark } from '#/components/LipMark'
import { site } from '#/lib/site'

/** Saved by the service worker; shown when there is no connection. No database, no data. */
export const Route = createFileRoute('/offline')({
  head: () => ({ meta: [{ title: `Sin conexión · ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: Offline,
})

function Offline() {
  return (
    <section className="container-site flex min-h-[60vh] flex-col items-start justify-center py-24">
      <LipMark className="h-10 w-16" />
      <h1 className="mt-6 font-display text-5xl leading-tight">
        Estás <span className="text-cherry">sin conexión.</span>
      </h1>
      <p className="mt-5 max-w-md text-lg text-wine-soft">
        Revisa tu internet y vuelve a intentarlo. Si lo prefieres, llámanos o escríbenos al {site.phoneDisplay}.
      </p>
      <a href="/" className="mt-8 inline-flex min-h-11 items-center rounded-full bg-cherry px-7 py-3.5 font-semibold text-white">
        Intentar de nuevo
      </a>
    </section>
  )
}
