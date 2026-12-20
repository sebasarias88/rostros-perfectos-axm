import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { appointments, clientPhotos, services } from '#/db/schema'

export type GalleryItem = { id: string; serviceName: string; serviceSlug: string; before: string | null; after: string | null }

/**
 * Public results: authorized photos of public services, grouped by visit into
 * before/after pairs. No client names ever leave the server.
 */
export const getGallery = createServerFn({ method: 'GET' }).handler(async () => {
  const rows = await getDb()
    .select({
      id: clientPhotos.id,
      kind: clientPhotos.kind,
      appointmentId: clientPhotos.appointmentId,
      serviceName: services.name,
      serviceSlug: services.slug,
      createdAt: clientPhotos.createdAt,
    })
    .from(clientPhotos)
    .innerJoin(appointments, eq(clientPhotos.appointmentId, appointments.id))
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(and(eq(clientPhotos.publicConsent, true), eq(services.isPublic, true)))
    .orderBy(desc(clientPhotos.createdAt))
    .limit(120)
  const byVisit = new Map<string, GalleryItem>()
  for (const r of rows) {
    const key = r.appointmentId!
    const item = byVisit.get(key) ?? { id: key, serviceName: r.serviceName, serviceSlug: r.serviceSlug, before: null, after: null }
    const url = `/api/gallery/${r.id}`
    if (r.kind === 'before') item.before ??= url
    else item.after ??= url
    byVisit.set(key, item)
  }
  return [...byVisit.values()].filter((i) => i.after || i.before)
})
