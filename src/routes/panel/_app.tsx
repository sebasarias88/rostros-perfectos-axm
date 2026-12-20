import { Link, Outlet, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import {
  Bell,
  CalendarDays,
  Home,
  LogOut,
  Package,
  Settings,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { LipMark } from '#/components/LipMark'
import { authClient } from '#/lib/auth-client'
import { getPanelUser } from '#/server/session'

export const Route = createFileRoute('/panel/_app')({
  beforeLoad: async () => {
    const user = await getPanelUser()
    if (!user) throw redirect({ to: '/panel/login' })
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
  { to: '/panel/ajustes', label: 'Ajustes', icon: Settings, roles: ['owner'] },
] as const

function PanelLayout() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const items = nav.filter((n) => (n.roles as readonly string[]).includes(user.role))
  const mobile = items.slice(0, 5)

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
          <div className="flex items-center gap-1">
            {items.slice(5).map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} aria-label={label} className="inline-flex size-11 items-center justify-center rounded-full text-wine-soft" activeProps={{ className: '!text-cherry' }}>
                <Icon size={20} />
              </Link>
            ))}
            <button type="button" onClick={logout} aria-label="Cerrar sesión" className="inline-flex size-11 items-center justify-center rounded-full text-wine-soft">
              <LogOut size={19} />
            </button>
          </div>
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
      </nav>
    </div>
  )
}
