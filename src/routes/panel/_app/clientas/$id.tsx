import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, MessageCircle, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Button, buttonClass } from '#/components/Button'
import { Badge } from '#/components/ui/Badge'
import { Card, EmptyState } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { formatCop } from '#/lib/format'
import { statusLabels, statusTone } from '#/lib/labels'
import { fmt } from '#/lib/time'
import { whatsappLink } from '#/lib/whatsapp'
import { getClient } from '#/server/panel/clients'
import { ClientDialog } from '#/components/panel/ClientDialog'
import { ClientMedia } from '#/components/panel/ClientMedia'

export const Route = createFileRoute('/panel/_app/clientas/$id')({
  loader: ({ params }) => getClient({ data: { id: params.id } }),
  pendingComponent: PanelSkeleton,
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.client.fullName ?? 'Clienta'} · Panel` }] }),
  component: ClientPage,
})

function ClientPage() {
  const { client, history, totalSpent } = Route.useLoaderData()
  const isOwner = totalSpent !== null
  const [editing, setEditing] = useState(false)
  const completed = history.filter((h) => h.status === 'completed').length

  return (
    <>
      <Link to="/panel/clientas" className="mb-6 inline-flex items-center gap-2 text-[15px] text-wine-soft">
        <ArrowLeft size={16} /> Clientas
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">{client.fullName}</h1>
          <p className="mt-1 text-wine-soft">
            {client.phone}
            {client.email ? ` · ${client.email}` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={whatsappLink(`Hola ${client.fullName.split(' ')[0]}, `, client.phone)} target="_blank" rel="noopener" className={buttonClass('outline')}>
            <MessageCircle size={17} /> WhatsApp
          </a>
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil size={16} /> Editar
          </Button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-[13px] text-muted">Visitas realizadas</p>
          <p className="mt-2 font-display text-3xl">{completed}</p>
        </Card>
        {totalSpent !== null && (
          <Card>
            <p className="text-[13px] text-muted">Total pagado</p>
            <p className="mt-2 font-display text-3xl text-cherry">{formatCop(totalSpent)}</p>
          </Card>
        )}
        <Card>
          <p className="text-[13px] text-muted">Cumpleaños</p>
          <p className="mt-2 font-display text-3xl">{client.birthday ? client.birthday.slice(5).split('-').reverse().join('/') : '—'}</p>
        </Card>
      </div>

      {(client.notes || client.clinicalNotes) && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {client.notes && (
            <Card>
              <p className="text-[13px] font-semibold text-muted">Notas</p>
              <p className="mt-2 whitespace-pre-line">{client.notes}</p>
            </Card>
          )}
          {client.clinicalNotes && (
            <Card className="!border-cherry/40">
              <p className="text-[13px] font-semibold text-cherry">Notas clínicas</p>
              <p className="mt-2 whitespace-pre-line">{client.clinicalNotes}</p>
            </Card>
          )}
        </div>
      )}

      <h2 className="mb-4 mt-10 font-display text-2xl">Historial</h2>
      {history.length === 0 ? (
        <EmptyState title="Sin citas todavía" />
      ) : (
        <ul className="grid gap-2">
          {history.map((h) => (
            <li key={h.id}>
              <Card className="flex flex-wrap items-center gap-4 !py-4">
                <span className="w-32 text-[14px] text-muted">{fmt.short(h.startsAt)} · {fmt.time(h.startsAt)}</span>
                <span className="min-w-0 flex-1 font-semibold">{h.serviceName}</span>
                {h.priceCop != null && <span className="text-[14px]">{formatCop(h.priceCop)}</span>}
                <Badge tone={statusTone[h.status]}>{statusLabels[h.status]}</Badge>
                {h.internalNote && <p className="w-full text-[14px] text-wine-soft">{h.internalNote}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <ClientMedia clientId={client.id} clientName={client.fullName} visits={history} isOwner={isOwner} />
      <ClientDialog key={String(editing)} open={editing} onClose={() => setEditing(false)} initial={client} />
    </>
  )
}
