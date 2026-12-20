import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { Button } from '#/components/Button'
import { ClientDialog } from '#/components/panel/ClientDialog'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { fmt } from '#/lib/time'
import { listClients } from '#/server/panel/clients'

export const Route = createFileRoute('/panel/_app/clientas/')({
  validateSearch: z.object({ q: z.string().optional() }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ deps }) => listClients({ data: { q: deps.q } }),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Clientas · Panel' }] }),
  component: ClientsPage,
})

function ClientsPage() {
  const list = Route.useLoaderData()
  const { q } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [term, setTerm] = useState(q ?? '')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      if ((q ?? '') !== term) navigate({ search: { q: term || undefined }, replace: true })
    }, 300)
    return () => clearTimeout(t)
  }, [term, q, navigate])

  return (
    <>
      <PageHeader
        title="Clientas"
        subtitle={`${list.length} ${list.length === 1 ? 'clienta' : 'clientas'}${q ? ' encontradas' : ''}`}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} /> Nueva clienta
          </Button>
        }
      />
      <label className="mb-6 flex items-center gap-3 rounded-2xl border border-line-strong bg-white px-4">
        <Search size={18} className="text-muted" />
        <span className="sr-only">Buscar clienta</span>
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar por nombre o celular" className="w-full py-3.5 text-[16px] outline-none" />
      </label>
      {list.length === 0 ? (
        <EmptyState title={q ? 'Sin resultados' : 'Aún no hay clientas'} text={q ? 'Prueba con otro nombre o número.' : 'Las clientas de la web se guardan aquí solas.'} />
      ) : (
        <ul className="grid gap-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link to="/panel/clientas/$id" params={{ id: c.id }}>
                <Card className="flex items-center gap-4 !py-4 transition-colors hover:border-cherry">
                  <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-cherry-soft font-semibold text-cherry">
                    {c.fullName.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.fullName}</span>
                    <span className="text-[14px] text-muted">{c.phone}</span>
                  </span>
                  <span className="hidden text-right text-[13px] text-muted sm:block">
                    {c.visits} {c.visits === 1 ? 'visita' : 'visitas'}
                    <br />
                    {c.lastVisitAt ? `Última: ${fmt.short(c.lastVisitAt)}` : 'Sin visitas aún'}
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ClientDialog open={creating} onClose={() => setCreating(false)} />
    </>
  )
}

