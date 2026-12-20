import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { and, eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments, clientPhotos, services } from '#/db/schema'

/**
 * Public result photo. Served only while it is authorized for the website and
 * belongs to a public service. Short cache so un-publishing takes effect fast.
 */
export const Route = createFileRoute('/api/gallery/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const [p] = await getDb()
          .select({ key: clientPhotos.objectKey })
          .from(clientPhotos)
          .innerJoin(appointments, eq(clientPhotos.appointmentId, appointments.id))
          .innerJoin(services, eq(appointments.serviceId, services.id))
          .where(and(eq(clientPhotos.id, params.id), eq(clientPhotos.publicConsent, true), eq(services.isPublic, true)))
          .limit(1)
        const obj = p && (await env.MEDIA.get(p.key))
        if (!obj) return new Response('No encontrado', { status: 404 })
        return new Response(obj.body, { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=600' } })
      },
    },
  },
})
