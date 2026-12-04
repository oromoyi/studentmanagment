import { asc, sql } from 'drizzle-orm'
import { createParent, deleteParent } from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { parents } from '@/lib/db/schema'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function ParentsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireRole(['admin'])
  const { view } = await searchParams
  const isAdd = view === 'add'

  const rows = isAdd
    ? []
    : await db
        .select({
          id: parents.id,
          fullName: parents.fullName,
          phone: parents.phone,
          userId: parents.userId,
          childCount: sql<number>`(select count(*)::int from parent_students ps where ps.parent_id = ${parents.id})`,
        })
        .from(parents)
        .orderBy(asc(parents.fullName))

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isAdd ? 'Add parent' : 'Parents and guardians'}
        description={
          isAdd
            ? 'Create a parent profile and optionally open or link a sign-in account.'
            : 'Parents see the results and attendance of linked students.'
        }
      />

      {isAdd ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="add-parent-heading">
          <h2 id="add-parent-heading" className="font-medium">
            Parent details
          </h2>
          <ActionForm action={createParent} submitLabel="Add parent">
            <Field label="Full name">
              <input name="fullName" required minLength={2} className={inputClass} />
            </Field>
            <Field label="Phone">
              <input name="phone" type="tel" className={inputClass} />
            </Field>
            <Field label="Sign-in email" hint="Optional. Links to an existing account, or opens a new one if you set a password.">
              <input name="accountEmail" type="email" className={inputClass} />
            </Field>
            <Field label="Initial password" hint="Optional (8+ chars). Fill in to open a new sign-in account directly.">
              <input name="accountPassword" type="password" minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
          </ActionForm>
        </section>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[520px] border-collapse">
            <caption className="sr-only">Parents and guardians</caption>
            <thead className="bg-muted/50">
              <tr>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Name</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Phone</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Children</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className={`${tableCellClass} text-center text-muted-foreground`}>
                    No parents added yet.
                  </td>
                </tr>
              ) : (
                rows.map((parent) => (
                  <tr key={parent.id}>
                    <td className={tableCellClass}>
                      <span className="font-medium">{parent.fullName}</span>
                      {parent.userId ? null : <span className="block text-xs text-muted-foreground">No sign-in account</span>}
                    </td>
                    <td className={tableCellClass}>{parent.phone ?? 'Not recorded'}</td>
                    <td className={`${tableCellClass} tabular-nums`}>{parent.childCount}</td>
                    <td className={`${tableCellClass} text-right`}>
                      <form action={deleteParent}>
                        <input type="hidden" name="parentId" value={parent.id} />
                        <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                          Remove
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
