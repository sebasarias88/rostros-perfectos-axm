import { Link } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LipMark } from './LipMark'
import { buttonClass } from './Button'

const nav = [
  { to: '/servicios', label: 'Servicios' },
  { to: '/', hash: 'resultados', label: 'Resultados' },
  { to: '/', hash: 'tu-visita', label: 'Tu visita' },
  { to: '/', hash: 'academia', label: 'Academia' },
] as const

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-colors ${
        scrolled ? 'border-line' : 'border-transparent'
      }`}
    >
      <div className="container-site flex h-[76px] items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Rostros Perfectos AXM, inicio">
          <LipMark />
          <span className="whitespace-nowrap font-display text-[19px] leading-none sm:text-[21px]">Rostros Perfectos</span>
          <span className="hidden text-[11px] tracking-[0.3em] text-muted sm:inline">AXM</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-9 text-[15px] lg:flex">
          {nav.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              hash={'hash' in item ? item.hash : undefined}
              className="text-wine transition-colors hover:text-cherry"
              activeProps={item.to === '/servicios' ? { className: 'text-cherry' } : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/reservar" className={buttonClass('primary', '!hidden !py-3 sm:!inline-flex')}>
            Reservar cita
          </Link>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong lg:hidden"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Menú móvil"
            className="overflow-hidden border-t border-line bg-white lg:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="container-site flex flex-col py-4">
              {nav.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  hash={'hash' in item ? item.hash : undefined}
                  onClick={() => setOpen(false)}
                  className="border-b border-line py-4 font-display text-2xl"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/reservar"
                onClick={() => setOpen(false)}
                className={buttonClass('primary', 'mt-5 w-full')}
              >
                Reservar cita
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
