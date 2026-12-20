import { createServerFn } from '@tanstack/react-start'
import { desc, eq, like, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { appointments, clients, payments, services } from '#/db/schema'
import { normalizePhone } from '#/lib/codes'
import { requireStaff } from '../guard.server'

export const listClients = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().trim().max(60).optional() }))
  .handler(async ({ data }) => {
    await requireStaff()
    const db = getDb()
    const q = data.q?.trim()
    const digits = q?.replace(/\D/g, '') ?? ''
    const rows = await db
      .select({
        id: clients.id,
        fullName: clients.fullName,
        phone: clients.phone,
        lastVisitAt: clients.lastVisitAt,
        createdAt: clients.createdAt,
        visits: sql<number>`(select count(*) from appointments a where a.client_id = ${clients.id} and a.status = 'completed')`,
      })
      .from(clients)
      .where(
        q
          ? digits.length >= 3
            ? or(like(clients.fullName, `%${q}%`), like(clients.phone, `%${digits}%`))
            : like(clients.fullName, `%${q}%`)
          : undefined,
      )
      .orderBy(desc(clients.createdAt))
      .limit(200)
    return rows.map((r) => ({ ...r, lastVisitAt: r.lastVisitAt?.getTime() ?? null }))
  })

export const getClient = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const me = await requireStaff()
    const db = getDb()
    const [client] = await db.select().from(clients).where(eq(clients.id, data.id)).limit(1)
    if (!client) throw new Error('NOT_FOUND')
    const history = await db
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        status: appointments.status,
        serviceName: services.name,
        priceCop: appointments.priceCop,
        internalNote: appointments.internalNote,
      })
      .from(appointments)
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(eq(appointments.clientId, client.id))
      .orderBy(desc(appointments.startsAt))
    const [spent] = await db
      .select({ total: sql<number>`coalesce(sum(${payments.amountCop}), 0)` })
      .from(payments)
      .where(eq(payments.clientId, client.id))
    return {
      client: { ...client, lastVisitAt: client.lastVisitAt?.getTime() ?? null, createdAt: client.createdAt.getTime() },
      history: history.map((h) => ({ ...h, startsAt: h.startsAt.getTime() })),
      totalSpent: me.role === 'owner' ? Number(spent.total) : null,
    }
  })

const clientInput = z.object({
  fullName: z.string().trim().min(3).max(80),
  phone: z.string().trim().min(10).max(20),
  email: z.union([z.literal(''), z.string().email()]).optional(),
  birthday: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  documentNumber: z.string().max(20).optional(),
  notes: z.string().max(2000).optional(),
  clinicalNotes: z.string().max(2000).optional(),
})

export const saveClient = createServerFn({ method: 'POST' })
  .validator(clientInput.extend({ id: z.string().optional() }))
  .handler(async ({ data }) => {
    await requireStaff()
    const db = getDb()
    const values = {
      fullName: data.fullName,
      phone: normalizePhone(data.phone),
      email: data.email || null,
      birthday: data.birthday || null,
      documentNumber: data.documentNumber || null,
      notes: data.notes || null,
      clinicalNotes: data.clinicalNotes || null,
    }
    const [dupe] = await db.select({ id: clients.id }).from(clients).where(eq(clients.phone, values.phone)).limit(1)
    if (dupe && dupe.id !== data.id) throw new Error('Ya existe una clienta con ese celular')
    if (data.id) {
      await db.update(clients).set(values).where(eq(clients.id, data.id))
      return { id: data.id }
    }
    const id = crypto.randomUUID()
    await db.insert(clients).values({ id, ...values, source: 'panel' })
    return { id }
  })
