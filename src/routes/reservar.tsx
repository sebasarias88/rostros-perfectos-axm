import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { buttonClass } from '#/components/Button'
import { seo } from '#/lib/seo'
import { site } from '#/lib/site'
import { whatsappLink } from '#/lib/whatsapp'

// Booking flow is built in feat/booking; this page keeps links working meanwhile.
export const Route = createFileRoute('/reservar')({
  validateSearch: z.object({ servicio: z.string().optional() }),
  head: () =>
    seo({
      title: `Reservar cita · ${site.name}`,
      description: 'Reserva tu cita en línea en Rostros Perfectos AXM, Armenia.',
      path: '/reservar',
    }),
  component: BookingPage,
})

function BookingPage() {
  const { servicio } = Route.useSearch()
  return (
    <section className="container-site flex min-h-[60vh] flex-col justify-center py-24">
      <p className="eyebrow">Reservas</p>
      <h1 className="mt-4 font-display text-5xl md:text-[64px]">
        Reserva tu cita <span className="text-cherry">en un minuto.</span>
      </h1>
      <p className="mt-5 max-w-lg text-lg text-wine-soft">
        La reserva en línea está en construcción. Mientras tanto, escríbenos y te agendamos de una vez.
      </p>
      <a
        className={buttonClass('primary', 'mt-8 self-start px-8 py-4 text-base')}
        href={whatsappLink(
          `Hola Natalia, quiero agendar una cita${servicio ? ` de ${servicio.replaceAll('-', ' ')}` : ''}.`,
        )}
      >
        Agendar por WhatsApp
      </a>
    </section>
  )
}
