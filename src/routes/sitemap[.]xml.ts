import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { services } from '#/db/schema'
import { site } from '#/lib/site'

/** Public pages only. Hidden services, the panel and appointment links never appear. */
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const rows = await getDb()
          .select({ slug: services.slug })
          .from(services)
          .where(and(eq(services.isPublic, true), eq(services.isActive, true)))
        const paths = ['/', '/servicios', '/resultados', '/reservar', ...rows.map((r) => `/servicios/${r.slug}`)]
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
          .map((p) => `  <url><loc>${site.url}${p === '/' ? '' : p}</loc></url>`)
          .join('\n')}\n</urlset>\n`
        return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } })
      },
    },
  },
})
