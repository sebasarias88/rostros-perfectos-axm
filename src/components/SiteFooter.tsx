import { Link } from '@tanstack/react-router'
import { instagramUrl, site } from '#/lib/site'
import { defaultWhatsappMessage, whatsappLink } from '#/lib/whatsapp'

export function SiteFooter() {
  return (
    <footer className="bg-wine text-[#F3DDE1]">
      <div className="container-site grid gap-10 py-14 text-[15px] leading-relaxed sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-[26px] text-white">Rostros Perfectos</p>
          <p className="mt-1 text-[11px] tracking-[0.3em]">AXM · BY NATALIA ORTIZ</p>
        </div>
        <div>
          <p className="mb-2 text-[11px] tracking-[0.3em] text-[#FF8FA3]">ESTUDIO</p>
          <p>
            {site.address.street}
            <br />
            {site.address.city}, {site.address.region}
          </p>
        </div>
        <div>
          <p className="mb-2 text-[11px] tracking-[0.3em] text-[#FF8FA3]">CONTACTO</p>
          <a className="block hover:text-white" href={whatsappLink(defaultWhatsappMessage)}>
            WhatsApp {site.phoneDisplay}
          </a>
          <a className="block hover:text-white" href={instagramUrl} rel="noopener" target="_blank">
            @{site.instagram}
          </a>
        </div>
        <div>
          <p className="mb-2 text-[11px] tracking-[0.3em] text-[#FF8FA3]">EXPLORA</p>
          <Link to="/servicios" className="block hover:text-white">
            Servicios
          </Link>
          <Link to="/resultados" className="block hover:text-white">
            Resultados
          </Link>
          <Link to="/reservar" className="block hover:text-white">
            Reservar cita
          </Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="container-site py-5 text-[13px] text-[#C9A9B0]">
          © {new Date().getFullYear()} {site.name}. Armenia, Quindío.
        </p>
      </div>
    </footer>
  )
}
