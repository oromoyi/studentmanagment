import { eq, sql } from 'drizzle-orm'
import { APIError } from 'better-auth/api'
import { auth } from '@/lib/auth'
import { db, pool } from '@/lib/db'
import { parents, students, teachers, user } from '@/lib/db/schema'
import type { Role } from '@/lib/constants'

type DbExecutor = Pick<typeof db, 'select' | 'update'>

export type AccountLink = { ok: true; userId: string | null } | { ok: false; message: string }
export type AccountCreateResult = { ok: true; userId: string } | { ok: false; message: string }

// Connects a profile to an existing sign-in account by email and assigns the matching role.
// Administrator accounts keep their role; each account can back only one profile.
export async function linkAccountByEmail(
  email: string | null,
  role: Role,
  executor: DbExecutor = db,
): Promise<AccountLink> {
  if (!email) return { ok: true, userId: null }

  const normalizedEmail = email.toLowerCase()
  const [account] = await executor
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(sql`lower(${user.email}) = ${normalizedEmail}`)
    .limit(1)

  if (!account) {
    return { ok: false, message: 'No account uses that email yet. Enter an initial password to open one, or ask them to sign up first.' }
  }

  const [studentLink, teacherLink, parentLink] = await Promise.all([
    executor.select({ id: students.id }).from(students).where(eq(students.userId, account.id)).limit(1),
    executor.select({ id: teachers.id }).from(teachers).where(eq(teachers.userId, account.id)).limit(1),
    executor.select({ id: parents.id }).from(parents).where(eq(parents.userId, account.id)).limit(1),
  ])
  if (studentLink.length || teacherLink.length || parentLink.length) {
    return { ok: false, message: 'That account is already linked to another profile.' }
  }

  if (account.role !== role && account.role !== 'admin') {
    await executor.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, account.id))
  }

  return { ok: true, userId: account.id }
}

// Opens a new Better Auth account on behalf of another person without changing the admin's session.
export async function createAuthAccount({
  name,
  email,
  password,
  role,
}: {
  name: string
  email: string
  password: string
  role: Role
}): Promise<AccountCreateResult> {
  const normalizedEmail = email.trim().toLowerCase()
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${normalizedEmail}`)
    .limit(1)

  if (existing) {
    return { ok: false, message: 'An account with this email already exists.' }
  }

  try {
    const created = await auth.api.signUpEmail({
      body: { name: name.trim(), email: normalizedEmail, password },
    })

    if (created.token) {
      await pool.query('delete from "session" where token = $1', [created.token])
    }

    if (created.user.role !== role) {
      await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, created.user.id))
    }

    return { ok: true, userId: created.user.id }
  } catch (error) {
    if (error instanceof APIError) {
      const bodyMessage =
        typeof error.body === 'object' && error.body !== null && 'message' in error.body
          ? String(error.body.message)
          : error.message
      return { ok: false, message: bodyMessage || 'Could not create the sign-in account.' }
    }
    return { ok: false, message: 'Could not create the sign-in account.' }
  }
}

export async function rollbackAuthAccount(userId: string) {
  await db.delete(user).where(eq(user.id, userId)).catch(() => {})
}
