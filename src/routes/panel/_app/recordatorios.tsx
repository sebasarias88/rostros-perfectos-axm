import { createFileRoute, useRouter } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { Button, buttonClass } from '#/components/Button'
import { Badge } from '#/components/ui/Badge'
import { Card, EmptyState, PageHeader } from '#/components/ui/PageHeader'
import { PanelSkeleton } from '#/components/ui/PanelSkeleton'
import { reminderLabels } from '#/lib/labels'
import { fmt } from '#/lib/time'
import { whatsappLink } from '#/lib/whatsapp'
import { listDueReminders, markReminder } from '#/server/panel/reminders'

export const Route = createFileRoute('/panel/_app/recordatorios')({
  loader: () => listDueReminders(),
  pendingComponent: PanelSkeleton,
  head: () => ({ meta: [{ title: 'Recordatorios · Panel' }] }),
  component: RemindersPage,
})

function RemindersPage() {
  const list = Route.useLoaderData()
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)

  async function mark(id: string, status: 'sent' | 'skipped') {
    setBusy(`${id}:${status}`)
    try {
      await markReminder({ data: { id, status } })
      await router.invalidate()
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Recordatorios"
        subtitle="Toca “Enviar”, se abre WhatsApp con el mensaje listo y luego márcalo como enviado."
      />
      {list.length === 0 ? (
        <EmptyState title="Todo al día" text="No hay recordatorios pendientes por hoy ni mañana." />
      ) : (
        <ul className="grid gap-3">
          <AnimatePresence initial={false}>
            {list.map((r) => (
              <motion.li key={r.id} layout exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.25 }}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="red">{reminderLabels[r.kind]}</Badge>
                    <span className="font-semibold">{r.clientName}</span>
                    <span className="text-[13px] text-muted">· {fmt.short(r.dueAt)}</span>
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed text-wine-soft">{r.message}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a href={whatsappLink(r.message, r.phone)} target="_blank" rel="noopener" className={buttonClass('primary')}>
                      <MessageCircle size={17} /> Enviar por WhatsApp
                    </a>
                    <Button variant="outline" loading={busy === `${r.id}:sent`} disabled={busy !== null} onClick={() => mark(r.id, 'sent')}>
                      Marcar enviado
                    </Button>
                    <Button variant="ghost" loading={busy === `${r.id}:skipped`} disabled={busy !== null} onClick={() => mark(r.id, 'skipped')}>
                      Omitir
                    </Button>
                  </div>
                </Card>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </>
  )
}
