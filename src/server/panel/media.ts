import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { appointments, clientPhotos, clients, consentTemplates, consents, services } from '#/db/schema'
import { requireStaff } from '../guard.server'

/** Photos, signed consents and consent templates for one client. */
export const getClientMedia = createServerFn({ method: 'GET' })
  .validator(z.object({ clientId: z.string() }))
  .handler(async ({ data }) => {
    const me = await requireStaff()
    const db = getDb()
    const photos = await db
      .select({
        id: clientPhotos.id,
        kind: clientPhotos.kind,
        publicConsent: clientPhotos.publicConsent,
        appointmentId: clientPhotos.appointmentId,
        createdAt: clientPhotos.createdAt,
        serviceName: services.name,
        servicePublic: services.isPublic,
      })
      .from(clientPhotos)
      .leftJoin(appointments, eq(clientPhotos.appointmentId, appointments.id))
      .leftJoin(services, eq(appointments.serviceId, services.id))
      .where(eq(clientPhotos.clientId, data.clientId))
      .orderBy(desc(clientPhotos.createdAt))
    const signed = await db
      .select({
        id: consents.id,
        name: consentTemplates.name,
        signedAt: consents.signedAt,
        allowsPublicPhotos: consents.allowsPublicPhotos,
        bodySnapshot: consents.bodySnapshot,
      })
      .from(consents)
      .innerJoin(consentTemplates, eq(consents.templateId, consentTemplates.id))
      .where(eq(consents.clientId, data.clientId))
      .orderBy(desc(consents.signedAt))
    const templates = await db
      .select({ id: consentTemplates.id, name: consentTemplates.name, body: consentTemplates.body })
      .from(consentTemplates)
      .where(eq(consentTemplates.isActive, true))
    return {
      canDelete: me.role === 'owner',
      photoPermission: signed.some((c) => c.allowsPublicPhotos),
      photos: photos.map((p) => ({ ...p, createdAt: p.createdAt.getTime(), servicePublic: p.servicePublic ?? false })),
      consents: signed.map((c) => ({ ...c, signedAt: c.signedAt.getTime() })),
      templates,
    }
  })

const PNG_PREFIX = 'data:image/png;base64,'

/** The client signs on Natalia's phone or tablet; the signature PNG goes to R2 `private/`. */
export const signConsent = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      clientId: z.string(),
      templateId: z.string(),
      appointmentId: z.string().nullable(),
      allowsPublicPhotos: z.boolean(),
      signature: z.string().startsWith(PNG_PREFIX).max(700_000),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff()
    const db = getDb()
    const [client] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, data.clientId)).limit(1)
    const [tpl] = await db.select().from(consentTemplates).where(eq(consentTemplates.id, data.templateId)).limit(1)
    if (!client || !tpl) throw new Error('Datos no válidos')
    const bytes = Uint8Array.from(atob(data.signature.slice(PNG_PREFIX.length)), (c) => c.charCodeAt(0))
    if (bytes.length < 500) throw new Error('Falta la firma')
    const id = crypto.randomUUID()
    const signatureKey = `private/signatures/${client.id}/${id}.png`
    await env.MEDIA.put(signatureKey, bytes, { httpMetadata: { contentType: 'image/png' } })
    await db.insert(consents).values({
      id,
      clientId: client.id,
      templateId: tpl.id,
      appointmentId: data.appointmentId,
      bodySnapshot: tpl.body,
      signatureKey,
      allowsPublicPhotos: data.allowsPublicPhotos,
    })
    return { id }
  })

/**
 * Publishing a photo needs: a signed authorization from the client and a link
 * to a visit of a service that is public on the website. Internal services
 * never reach the public gallery.
 */
export const setPhotoPublic = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), value: z.boolean() }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const [photo] = await db
      .select({ id: clientPhotos.id, clientId: clientPhotos.clientId, servicePublic: services.isPublic })
      .from(clientPhotos)
      .leftJoin(appointments, eq(clientPhotos.appointmentId, appointments.id))
      .leftJoin(services, eq(appointments.serviceId, services.id))
      .where(eq(clientPhotos.id, data.id))
      .limit(1)
    if (!photo) throw new Error('Foto no encontrada')
    if (data.value) {
      if (!photo.servicePublic) throw new Error('Solo se publican fotos de servicios que se muestran en la web')
      const [ok] = await db
        .select({ id: consents.id })
        .from(consents)
        .where(and(eq(consents.clientId, photo.clientId), eq(consents.allowsPublicPhotos, true)))
        .limit(1)
      if (!ok) throw new Error('La clienta no ha firmado la autorización para publicar fotos')
    }
    await db.update(clientPhotos).set({ publicConsent: data.value }).where(eq(clientPhotos.id, photo.id))
    return { ok: true }
  })

export const deletePhoto = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const [photo] = await db.select().from(clientPhotos).where(eq(clientPhotos.id, data.id)).limit(1)
    if (!photo) return { ok: true }
    await env.MEDIA.delete(photo.objectKey)
    await db.delete(clientPhotos).where(eq(clientPhotos.id, photo.id))
    return { ok: true }
  })
