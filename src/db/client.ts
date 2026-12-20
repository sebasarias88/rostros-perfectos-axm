import { env } from 'cloudflare:workers'
import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema'

/** Drizzle client bound to the D1 database. Server-only. */
export function getDb() {
  return drizzle(env.DB, { schema })
}
