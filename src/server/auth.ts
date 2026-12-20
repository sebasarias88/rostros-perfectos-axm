import { env } from 'cloudflare:workers'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { getDb } from '#/db/client'
import * as schema from '#/db/auth-schema'

type Auth = ReturnType<typeof createAuth>
let instance: Auth | undefined

function createAuth() {
  return betterAuth({
    secret: (env as unknown as { BETTER_AUTH_SECRET: string }).BETTER_AUTH_SECRET,
    baseURL: env.SITE_URL,
    trustedOrigins: [env.SITE_URL, 'http://localhost:3000'],
    database: drizzleAdapter(getDb(), { provider: 'sqlite', schema }),
    // Single-owner panel: nobody can create an account from the outside.
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, window: 60, max: 20 },
  })
}

export function getAuth() {
  instance ??= createAuth()
  return instance
}
