import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments } from '#/db/schema'
import { requireStaff } from '#/server/guard.server'

/** Streams a private deposit receipt to logged-in owner/reception only. */
export const Route = createFileRoute('/api/panel/proof/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          await requireStaff(['owner', 'reception'])
        } catch {
          return new Response('No autorizado', { status: 401 })
        }
        const [a] = await getDb()
          .select({ key: appointments.depositProofKey })
          .from(appointments)
          .where(eq(appointments.id, params.id))
          .limit(1)
        if (!a?.key) return new Response('No encontrado', { status: 404 })
        const obj = await env.MEDIA.get(a.key)
        if (!obj) return new Response('No encontrado', { status: 404 })
        const headers = new Headers()
        obj.writeHttpMetadata(headers)
        headers.set('cache-control', 'private, no-store')
        return new Response(obj.body, { headers })
      },
    },
  },
})
