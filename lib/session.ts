import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { ROLES, type Role } from '@/lib/constants'

export type CurrentUser = {
  id: string
  name: string
  email: string
  role: Role
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null

  const role = ROLES.find((candidate) => candidate === session.user.role) ?? 'student'
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role,
  }
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')
  return user
}

export async function requireRole(allowedRoles: readonly Role[]): Promise<CurrentUser> {
  const user = await requireUser()
  if (!allowedRoles.includes(user.role)) redirect('/dashboard')
  return user
}

// Use in server actions and route handlers: returns the user only when their role is allowed.
export async function authorize(allowedRoles: readonly Role[]): Promise<CurrentUser | null> {
  const user = await getCurrentUser()
  if (!user || !allowedRoles.includes(user.role)) return null
  return user
}
