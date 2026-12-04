import { desc, eq } from 'drizzle-orm'
import { createAccount, updateAccountRole } from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS, ROLES, type Role } from '@/lib/constants'
import { db } from '@/lib/db'
import { parents, students, teachers, user } from '@/lib/db/schema'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const actor = await requireRole(['admin'])
  const { view } = await searchParams
  const isOpen = view === 'open'

  const rows = isOpen
    ? []
    : await db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
          studentName: students.fullName,
          teacherName: teachers.fullName,
          parentName: parents.fullName,
        })
        .from(user)
        .leftJoin(students, eq(students.userId, user.id))
        .leftJoin(teachers, eq(teachers.userId, user.id))
        .leftJoin(parents, eq(parents.userId, user.id))
        .orderBy(desc(user.createdAt))

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isOpen ? 'Open new account' : 'Sign-in accounts'}
        description={
          isOpen
            ? 'Create a sign-in account for an administrator, teacher, student, or parent.'
            : 'View sign-in accounts, linked profiles, and manage account roles.'
        }
      />

      {isOpen ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="open-account-heading">
          <h2 id="open-account-heading" className="font-medium">
            Account details
          </h2>
          <ActionForm action={createAccount} submitLabel="Open account">
            <Field label="Full name">
              <input name="name" required minLength={2} className={inputClass} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Password" hint="At least 8 characters. Share this with the user to sign in.">
              <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
            <Field label="Role">
              <select name="role" required defaultValue="teacher" className={inputClass}>
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </Field>
          </ActionForm>
          <p className="text-xs text-muted-foreground">
            To connect a Teacher, Student, or Parent account to a school profile, enter their email when adding the profile (or on a student&apos;s page).
          </p>
        </section>
      ) : (
        <section aria-labelledby="accounts-list-heading" className="grid gap-4">
          <h2 id="accounts-list-heading" className="font-medium">
            {rows.length} {rows.length === 1 ? 'account' : 'accounts'}
          </h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[600px] border-collapse">
              <caption className="sr-only">Sign-in accounts</caption>
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Name</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Email</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Linked profile</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Role</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className={`${tableCellClass} text-center text-muted-foreground`}>
                      No accounts yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((account) => {
                    const linkedProfile = account.studentName
                      ? `Student: ${account.studentName}`
                      : account.teacherName
                        ? `Teacher: ${account.teacherName}`
                        : account.parentName
                          ? `Parent: ${account.parentName}`
                          : 'Not linked'
                    const isSelf = account.id === actor.id

                    return (
                      <tr key={account.id}>
                        <td className={`${tableCellClass} font-medium`}>{account.name}</td>
                        <td className={tableCellClass}>{account.email}</td>
                        <td className={`${tableCellClass} text-muted-foreground`}>{linkedProfile}</td>
                        <td className={tableCellClass}>
                          {isSelf ? (
                            <span className="font-medium text-primary">
                              {ROLE_LABELS[account.role as Role] ?? account.role} (you)
                            </span>
                          ) : (
                            <form action={updateAccountRole} className="flex items-center gap-2">
                              <input type="hidden" name="userId" value={account.id} />
                              <select
                                name="role"
                                defaultValue={account.role}
                                aria-label={`Role for ${account.name}`}
                                className={`${inputClass} h-8 w-36`}
                              >
                                {ROLES.map((role) => (
                                  <option key={role} value={role}>
                                    {ROLE_LABELS[role]}
                                  </option>
                                ))}
                              </select>
                              <Button type="submit" variant="outline" size="sm">
                                Save
                              </Button>
                            </form>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
