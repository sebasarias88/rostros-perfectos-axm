import { getRequestHeaders } from '@tanstack/react-start/server'
import { eq } from 'drizzle-orm'
import { getDb } from '#/db/client'
import { staff } from '#/db/schema'
import { getAuth } from './auth'

export type PanelUser = {
  userId: string
  name: string
  email: string
  staffId: string
  role: 'owner' | 'reception' | 'professional'
}

/**
 * Every panel server function starts with this. It checks the session cookie
 * AND that the user is linked to an active staff member — being logged in is
 * not enough to read the business data.
 */
export async function requireStaff(roles?: PanelUser['role'][]): Promise<PanelUser> {
  const session = await getAuth().api.getSession({ headers: getRequestHeaders() as unknown as Headers })
  if (!session) throw new Error('UNAUTHORIZED')
  const db = getDb()
  const [member] = await db.select().from(staff).where(eq(staff.userId, session.user.id)).limit(1)
  if (!member || !member.isActive) throw new Error('FORBIDDEN')
  if (roles && !roles.includes(member.role)) throw new Error('FORBIDDEN')
  return {
    userId: session.user.id,
    name: member.name,
    email: session.user.email,
    staffId: member.id,
    role: member.role,
  }
}

