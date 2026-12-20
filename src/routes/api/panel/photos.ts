import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { and, eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments, clientPhotos, clients } from '#/db/schema'
import { requireStaff } from '#/server/guard.server'

const MAX_BYTES = 2 * 1024 * 1024 // the browser already shrinks photos to WebP
const KINDS = new Set(['before', 'after', 'progress'])

/** Uploads a clinical photo to R2 `private/` (never served by /media). */
export const Route = createFileRoute('/api/panel/photos')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await requireStaff()
        } catch {
          return Response.json({ error: 'No autorizado' }, { status: 401 })
        }
        const origin = request.headers.get('origin')
        if (origin && origin !== new URL(request.url).origin) {
          return Response.json({ error: 'Origen no permitido' }, { status: 403 })
        }
        const form = await request.formData()
        const clientId = String(form.get('clientId') ?? '')
        const kind = String(form.get('kind') ?? '')
        const appointmentId = String(form.get('appointmentId') ?? '') || null
        const file = form.get('file')
        if (!(file instanceof File) || !KINDS.has(kind)) return Response.json({ error: 'Solicitud no válida' }, { status: 400 })
        if (file.type !== 'image/webp' || file.size > MAX_BYTES) {
          return Response.json({ error: 'La foto no se pudo preparar. Intenta con otra.' }, { status: 400 })
        }
        const db = getDb()
        const [client] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).limit(1)
        if (!client) return Response.json({ error: 'Clienta no encontrada' }, { status: 404 })
        if (appointmentId) {
          const [a] = await db
            .select({ id: appointments.id })
            .from(appointments)
            .where(and(eq(appointments.id, appointmentId), eq(appointments.clientId, client.id)))
            .limit(1)
          if (!a) return Response.json({ error: 'Cita no válida' }, { status: 400 })
        }
        const id = crypto.randomUUID()
        const objectKey = `private/photos/${client.id}/${id}.webp`
        await env.MEDIA.put(objectKey, file.stream(), { httpMetadata: { contentType: 'image/webp' } })
        await db.insert(clientPhotos).values({ id, clientId: client.id, appointmentId, kind: kind as 'before', objectKey })
        return Response.json({ id })
      },
    },
  },
})
