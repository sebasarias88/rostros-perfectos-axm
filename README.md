# Rostros Perfectos AXM

Web pública + reserva en línea + panel de gestión para **Rostros Perfectos AXM** (Natalia Ortiz Centro Estético), Armenia, Quindío.

## Stack

| Parte | Tecnología |
| --- | --- |
| Framework | TanStack Start (React 19, SSR para SEO) |
| Hosting | Cloudflare Workers |
| Base de datos | Cloudflare D1 (SQLite) con Drizzle ORM |
| Imágenes | Cloudflare R2 (`public/` para la web, `private/` para fotos clínicas) |
| Estilos | Tailwind CSS v4 + Motion |
| Tareas programadas | Cron de Cloudflare (recordatorios diarios, 8:00 a. m.) |
| Paquetes | pnpm |

## Primeros pasos en tu Mac

```bash
pnpm install
pnpm db:migrate:local   # crea las tablas en la base local
pnpm db:seed:local      # carga los datos predeterminados
pnpm dev                # http://localhost:3000
```

## Base de datos

- El esquema vive en `src/db/schema.ts`. Después de cambiarlo: `pnpm db:generate` crea la migración en `drizzle/`.
- `seed/build-seed.py` genera `seed/seed.sql`. Todo lo que tiene `needs_review = 1` (precios, duraciones, textos, insumos, cursos) es **predeterminado** hasta que Natalia lo confirme.
- Los servicios con `is_public = 0` (categoría Armonización) se agendan y contabilizan en el panel, pero **nunca** salen en la web: el filtro está en el servidor (`src/server/catalog.ts`).

## Despliegue (cuenta de Cloudflare de la clienta)

1. `pnpm wrangler login`
2. `pnpm wrangler d1 create rostros-perfectos-axm` y copiar el `database_id` en `wrangler.jsonc`.
3. `pnpm wrangler r2 bucket create rostros-perfectos-axm-media`
4. `pnpm db:migrate && pnpm db:seed`
5. `pnpm deploy`

`SITE_URL` en `wrangler.jsonc` es provisional hasta comprar el dominio.
