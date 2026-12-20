import { createServerFn } from '@tanstack/react-start'
import { asc, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { clients, courseEditions, courses, enrollments, paymentMethods, payments } from '#/db/schema'
import { normalizePhone } from '#/lib/codes'
import { requireStaff } from '../guard.server'

export const getAcademy = createServerFn({ method: 'GET' }).handler(async () => {
  await requireStaff(['owner', 'reception'])
  const db = getDb()
  const courseRows = await db.select().from(courses).orderBy(asc(courses.name))
  const editions = await db.select().from(courseEditions).orderBy(desc(courseEditions.startsOn))
  const students = await db
    .select({
      id: enrollments.id,
      editionId: enrollments.editionId,
      status: enrollments.status,
      totalCop: enrollments.totalCop,
      clientName: clients.fullName,
      phone: clients.phone,
      paidCop: sql<number>`(select coalesce(sum(p.amount_cop), 0) from payments p where p.enrollment_id = ${enrollments.id})`,
    })
    .from(enrollments)
    .innerJoin(clients, eq(enrollments.clientId, clients.id))
    .orderBy(asc(clients.fullName))
  return { courses: courseRows, editions, students }
})

export const saveCourse = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(3).max(120),
      shortDescription: z.string().trim().min(3).max(160),
      description: z.string().trim().max(2000).nullable(),
      durationDays: z.number().int().min(1).max(60),
      priceCop: z.number().int().min(0).max(50_000_000).nullable(),
      includesKit: z.boolean(),
      isPublic: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    const db = getDb()
    const { id, ...values } = data
    if (id) {
      await db.update(courses).set({ ...values, needsReview: false }).where(eq(courses.id, id))
      return { id }
    }
    const slug = values.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60)
    const newId = crypto.randomUUID()
    await db.insert(courses).values({ id: newId, slug: `${slug}-${newId.slice(0, 4)}`, ...values })
    return { id: newId }
  })

export const addEdition = createServerFn({ method: 'POST' })
  .validator(z.object({ courseId: z.string(), startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), seats: z.number().int().min(1).max(50) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner'])
    await getDb().insert(courseEditions).values(data)
    return { ok: true }
  })

export const enrollStudent = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editionId: z.string(),
      fullName: z.string().trim().min(3).max(80),
      phone: z.string().trim().min(10).max(20),
      totalCop: z.number().int().min(0).max(50_000_000),
    }),
  )
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    const db = getDb()
    const [edition] = await db.select().from(courseEditions).where(eq(courseEditions.id, data.editionId)).limit(1)
    if (!edition) throw new Error('Grupo no encontrado')
    const [taken] = await db
      .select({ n: sql<number>`count(*)` })
      .from(enrollments)
      .where(sql`${enrollments.editionId} = ${edition.id} and ${enrollments.status} != 'cancelled'`)
    if (taken.n >= edition.seats) throw new Error('Este grupo ya no tiene cupos')
    const phone = normalizePhone(data.phone)
    const [existing] = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1)
    const clientId = existing?.id ?? crypto.randomUUID()
    if (!existing) await db.insert(clients).values({ id: clientId, fullName: data.fullName, phone, source: 'academia' })
    await db.insert(enrollments).values({ editionId: edition.id, clientId, totalCop: data.totalCop, status: 'reserved' })
    return { ok: true }
  })

export const addEnrollmentPayment = createServerFn({ method: 'POST' })
  .validator(z.object({ enrollmentId: z.string(), amountCop: z.number().int().positive().max(50_000_000), method: z.enum(paymentMethods) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    const db = getDb()
    const [en] = await db.select().from(enrollments).where(eq(enrollments.id, data.enrollmentId)).limit(1)
    if (!en) throw new Error('Inscripción no encontrada')
    await db.insert(payments).values({
      kind: 'course',
      amountCop: data.amountCop,
      method: data.method,
      clientId: en.clientId,
      enrollmentId: en.id,
      paidAt: new Date(),
    })
    const [paid] = await db
      .select({ total: sql<number>`coalesce(sum(${payments.amountCop}), 0)` })
      .from(payments)
      .where(eq(payments.enrollmentId, en.id))
    if (Number(paid.total) >= en.totalCop && en.status !== 'completed') {
      await db.update(enrollments).set({ status: 'paid' }).where(eq(enrollments.id, en.id))
    }
    return { ok: true }
  })

export const setEnrollmentStatus = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string(), status: z.enum(['interested', 'reserved', 'paid', 'completed', 'cancelled']) }))
  .handler(async ({ data }) => {
    await requireStaff(['owner', 'reception'])
    await getDb()
      .update(enrollments)
      .set({ status: data.status, certificateIssuedAt: data.status === 'completed' ? new Date() : null })
      .where(eq(enrollments.id, data.id))
    return { ok: true }
  })
