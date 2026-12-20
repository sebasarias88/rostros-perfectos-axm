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
cp .dev.vars.example .dev.vars   # y pon un secreto largo en BETTER_AUTH_SECRET
pnpm db:migrate:local   # crea las tablas en la base local
pnpm db:seed:local      # carga los datos predeterminados
pnpm dev                # http://localhost:3000
```

## Panel de Natalia

- Entra a `/panel`. La primera vez te lleva a `/panel/configurar` para crear la cuenta de la dueña; esa pantalla se bloquea sola cuando ya existe una cuenta.
- El registro público está apagado: nadie puede crear cuentas desde fuera.
- Roles (tabla `staff`): `owner` ve todo, incluida la plata; `reception` agenda, cobra y verifica abonos; `professional` solo ve su agenda.
- Módulos: inicio, agenda (cobro, abonos, notas, nueva cita con servicios internos), clientas, recordatorios por WhatsApp, caja, servicios, inventario y ajustes.

## Base de datos

- El esquema vive en `src/db/schema.ts`. Después de cambiarlo: `pnpm db:generate` crea la migración en `drizzle/`.
- `seed/build-seed.py` genera `seed/seed.sql`. Todo lo que tiene `needs_review = 1` (precios, duraciones, textos, insumos, cursos) es **predeterminado** hasta que Natalia lo confirme.
- Los servicios con `is_public = 0` (categoría Armonización) se agendan y contabilizan en el panel, pero **nunca** salen en la web: el filtro está en el servidor (`src/server/catalog.ts`).

## Despliegue (cuenta de Cloudflare de la clienta)

1. `pnpm wrangler login`
2. `pnpm wrangler d1 create rostros-perfectos-axm` y copiar el `database_id` en `wrangler.jsonc`.
3. `pnpm wrangler r2 bucket create rostros-perfectos-axm-media`
4. `pnpm wrangler secret put BETTER_AUTH_SECRET` (un texto largo y aleatorio)
5. `pnpm db:migrate && pnpm db:seed`
6. `pnpm deploy` y entrar a `/panel/configurar` para crear la cuenta de Natalia.

`SITE_URL` en `wrangler.jsonc` es provisional hasta comprar el dominio.
