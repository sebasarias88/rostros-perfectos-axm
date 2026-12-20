import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { consents } from '#/db/schema'
import { requireStaff } from '#/server/guard.server'

/** Streams a consent signature to logged-in staff only. */
export const Route = createFileRoute('/api/panel/signature/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          await requireStaff()
        } catch {
          return new Response('No autorizado', { status: 401 })
        }
        const [c] = await getDb().select({ key: consents.signatureKey }).from(consents).where(eq(consents.id, params.id)).limit(1)
        const obj = c && (await env.MEDIA.get(c.key))
        if (!obj) return new Response('No encontrado', { status: 404 })
        return new Response(obj.body, { headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' } })
      },
    },
  },
})
