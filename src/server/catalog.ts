import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '#/db/client'
import { courses, serviceCategories, services } from '#/db/schema'

const publicServiceColumns = {
  id: services.id,
  slug: services.slug,
  name: services.name,
  shortDescription: services.shortDescription,
  description: services.description,
  durationMin: services.durationMin,
  priceCop: services.priceCop,
  isPriceFrom: services.isPriceFrom,
  isNew: services.isNew,
  imageKey: services.imageKey,
  faq: services.faq,
  categorySlug: serviceCategories.slug,
  categoryName: serviceCategories.name,
}

export type PublicService = Awaited<ReturnType<typeof getPublicServices>>[number]

/** Public catalog. Private (internal) services are filtered out here, on the server. */
export const getPublicServices = createServerFn({ method: 'GET' }).handler(async () => {
  const db = getDb()
  return db
    .select(publicServiceColumns)
    .from(services)
    .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
    .where(and(eq(services.isPublic, true), eq(services.isActive, true)))
    .orderBy(asc(serviceCategories.sortOrder), asc(services.sortOrder))
})

export const getPublicService = createServerFn({ method: 'GET' })
  .validator(z.object({ slug: z.string().min(1).max(120) }))
  .handler(async ({ data }) => {
    const db = getDb()
    const [row] = await db
      .select(publicServiceColumns)
      .from(services)
      .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
      .where(
        and(eq(services.slug, data.slug), eq(services.isPublic, true), eq(services.isActive, true)),
      )
      .limit(1)
    if (!row) throw notFound()
    return row
  })

export const getPublicCourses = createServerFn({ method: 'GET' }).handler(async () => {
  const db = getDb()
  return db
    .select({
      slug: courses.slug,
      name: courses.name,
      shortDescription: courses.shortDescription,
      durationDays: courses.durationDays,
      priceCop: courses.priceCop,
      includesKit: courses.includesKit,
    })
    .from(courses)
    .where(eq(courses.isPublic, true))
})
