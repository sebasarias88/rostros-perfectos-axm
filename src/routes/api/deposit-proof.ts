import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments } from '#/db/schema'

const MAX_BYTES = 6 * 1024 * 1024
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])

/**
 * The client uploads her deposit receipt with the secret link token.
 * Saved under R2 `private/` — only the panel can read it.
 */
export const Route = createFileRoute('/api/deposit-proof')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const form = await request.formData()
        const token = String(form.get('token') ?? '')
        const file = form.get('file')
        if (!/^[a-f0-9]{32}$/.test(token) || !(file instanceof File)) {
          return Response.json({ error: 'Solicitud no válida' }, { status: 400 })
        }
        if (file.size > MAX_BYTES || !TYPES.has(file.type)) {
          return Response.json({ error: 'Sube una foto o PDF de máximo 6 MB' }, { status: 400 })
        }
        const db = getDb()
        const [a] = await db
          .select({ id: appointments.id, depositStatus: appointments.depositStatus })
          .from(appointments)
          .where(eq(appointments.manageToken, token))
          .limit(1)
        if (!a || a.depositStatus === 'verified') {
          return Response.json({ error: 'Cita no encontrada' }, { status: 404 })
        }
        const ext = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1]
        const key = `private/deposits/${a.id}-${Date.now()}.${ext}`
        await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } })
        await db
          .update(appointments)
          .set({ depositProofKey: key, depositStatus: 'to_verify' })
          .where(eq(appointments.id, a.id))
        return Response.json({ ok: true })
      },
    },
  },
})
