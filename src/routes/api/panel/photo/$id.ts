import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { clientPhotos } from '#/db/schema'
import { requireStaff } from '#/server/guard.server'

/** Streams a private client photo to logged-in staff only. */
export const Route = createFileRoute('/api/panel/photo/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          await requireStaff()
        } catch {
          return new Response('No autorizado', { status: 401 })
        }
        const [p] = await getDb().select({ key: clientPhotos.objectKey }).from(clientPhotos).where(eq(clientPhotos.id, params.id)).limit(1)
        const obj = p && (await env.MEDIA.get(p.key))
        if (!obj) return new Response('No encontrado', { status: 404 })
        return new Response(obj.body, { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=3600' } })
      },
    },
  },
})
