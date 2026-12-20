import { Link, Outlet, createFileRoute, redirect, useLocation, useNavigate } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import {
  BarChart3,
  Bell,
  CalendarDays,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Package,
  Settings,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react'
import { LipMark } from '#/components/LipMark'
import { authClient } from '#/lib/auth-client'
import { getPanelUser } from '#/server/session'

export const Route = createFileRoute('/panel/_app')({
  beforeLoad: async ({ location }) => {
    const user = await getPanelUser()
    if (!user) throw redirect({ to: '/panel/login' })
    // Sections a role can't use send her back to the start (the server also refuses the data).
    const section = nav.find((n) => n.to !== '/panel' && location.pathname.startsWith(n.to))
    if (section && !(section.roles as readonly string[]).includes(user.role)) throw redirect({ to: '/panel' })
    return { user }
  },
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: PanelLayout,
})

const nav = [
  { to: '/panel', label: 'Inicio', icon: Home, roles: ['owner', 'reception', 'professional'] },
  { to: '/panel/agenda', label: 'Agenda', icon: CalendarDays, roles: ['owner', 'reception', 'professional'] },
  { to: '/panel/clientas', label: 'Clientas', icon: Users, roles: ['owner', 'reception', 'professional'] },
  { to: '/panel/recordatorios', label: 'Recordatorios', icon: Bell, roles: ['owner', 'reception'] },
  { to: '/panel/caja', label: 'Caja', icon: Wallet, roles: ['owner'] },
  { to: '/panel/servicios', label: 'Servicios', icon: Sparkles, roles: ['owner'] },
  { to: '/panel/inventario', label: 'Inventario', icon: Package, roles: ['owner', 'reception'] },
  { to: '/panel/academia', label: 'Academia', icon: GraduationCap, roles: ['owner', 'reception'] },
  { to: '/panel/equipo', label: 'Equipo', icon: UserRound, roles: ['owner'] },
  { to: '/panel/estadisticas', label: 'Estadísticas', icon: BarChart3, roles: ['owner'] },
  { to: '/panel/ajustes', label: 'Ajustes', icon: Settings, roles: ['owner'] },
] as const

function PanelLayout() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const items = nav.filter((n) => (n.roles as readonly string[]).includes(user.role))
  // Bottom bar: 5 slots. With more sections, the 5th becomes "Más" and opens a sheet.
  const hasMore = items.length > 5
  const mobile = hasMore ? items.slice(0, 4) : items
  const extra = hasMore ? items.slice(4) : []
  const [moreOpen, setMoreOpen] = useState(false)
  const pathname = useLocation({ select: (l) => l.pathname })
  const extraActive = extra.some((n) => pathname.startsWith(n.to))
  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  async function logout() {
    await authClient.signOut()
    await navigate({ to: '/panel/login' })
  }

  return (
    <div className="min-h-dvh bg-[#FFFBFB] lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white p-5 lg:flex">
        <Link to="/panel" className="mb-8 flex items-center gap-2.5 px-2">
          <LipMark />
          <span className="whitespace-nowrap font-display text-[19px]">Rostros Perfectos</span>
        </Link>
        <nav aria-label="Panel" className="grid gap-1">
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === '/panel' }}
              className="flex items-center gap-3 rounded-2xl px-3 py-3 text-[15px] text-wine-soft transition-colors hover:bg-cherry-soft hover:text-wine"
              activeProps={{ className: '!bg-cherry-soft !text-cherry font-semibold' }}
            >
              <Icon size={19} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-line pt-4">
          <p className="px-2 text-[14px] font-semibold">{user.name}</p>
          <p className="px-2 text-[13px] text-muted">{user.email}</p>
          <button type="button" onClick={logout} className="mt-3 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-[15px] text-wine-soft hover:bg-cherry-soft">
            <LogOut size={18} /> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="min-w-0 pb-28 lg:pb-0">
        <header className="flex items-center justify-between border-b border-line bg-white px-5 py-4 lg:hidden">
          <Link to="/panel" className="flex items-center gap-2">
            <LipMark />
            <span className="font-display text-lg">Panel</span>
          </Link>
          {!hasMore && (
            <button type="button" onClick={logout} aria-label="Cerrar sesión" className="inline-flex size-11 items-center justify-center rounded-full text-wine-soft">
              <LogOut size={19} />
            </button>
          )}
        </header>
        <main id="contenido" className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Panel móvil" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {mobile.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === '/panel' }}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted"
            activeProps={{ className: '!text-cherry font-semibold' }}
          >
            <Icon size={21} />
            {label}
          </Link>
        ))}
        {hasMore && (
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls="panel-more"
            onClick={() => setMoreOpen((o) => !o)}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${moreOpen || extraActive ? 'font-semibold text-cherry' : 'text-muted'}`}
          >
            <Menu size={21} />
            Más
          </button>
        )}
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Cerrar menú"
              className="fixed inset-0 z-30 bg-wine/20 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              id="panel-more"
              role="menu"
              aria-label="Más secciones"
              className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 rounded-[24px] border border-line bg-white p-2 shadow-[0_24px_60px_-20px_rgba(58,10,22,0.35)] lg:hidden"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {extra.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-4 py-3.5 text-[15px] text-wine-soft"
                  activeProps={{ className: '!bg-cherry-soft !text-cherry font-semibold' }}
                >
                  <Icon size={19} />
                  {label}
                </Link>
              ))}
              <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-3 rounded-2xl border-t border-line px-4 py-3.5 text-[15px] text-wine-soft">
                <LogOut size={18} /> Cerrar sesión
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
