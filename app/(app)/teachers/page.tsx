import Link from 'next/link'
import { asc, eq } from 'drizzle-orm'
import { createTeacher, deleteTeacher } from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { classSubjects, classes, subjects, teachers } from '@/lib/db/schema'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function TeachersPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireRole(['admin'])
  const { view } = await searchParams
  const isAdd = view === 'add'

  const [rows, assignmentRows] = isAdd
    ? [[], []]
    : await Promise.all([
        db
          .select({
            id: teachers.id,
            fullName: teachers.fullName,
            employeeCode: teachers.employeeCode,
            specialization: teachers.specialization,
            userId: teachers.userId,
          })
          .from(teachers)
          .orderBy(asc(teachers.fullName)),
        db
          .select({
            teacherId: classSubjects.teacherId,
            className: classes.name,
            section: classes.section,
            subjectName: subjects.name,
          })
          .from(classSubjects)
          .innerJoin(classes, eq(classSubjects.classId, classes.id))
          .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
          .orderBy(asc(classes.name), asc(classes.section), asc(subjects.name)),
      ])

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isAdd ? 'Add teacher' : 'Teachers'}
        description={
          isAdd
            ? 'Create a teacher profile and optionally open or link a sign-in account.'
            : 'Teachers mark attendance and enter marks for the subjects assigned to them.'
        }
      />

      {isAdd ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="add-teacher-heading">
          <h2 id="add-teacher-heading" className="font-medium">
            Teacher details
          </h2>
          <ActionForm action={createTeacher} submitLabel="Add teacher">
            <Field label="Full name">
              <input name="fullName" required minLength={2} className={inputClass} />
            </Field>
            <Field label="Employee code">
              <input name="employeeCode" required className={inputClass} />
            </Field>
            <Field label="Specialization">
              <input name="specialization" className={inputClass} />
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
          <table className="w-full min-w-[560px] border-collapse">
            <caption className="sr-only">Teachers</caption>
            <thead className="bg-muted/50">
              <tr>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Employee code</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Name</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Specialization</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Subjects</th>
                <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className={`${tableCellClass} text-center text-muted-foreground`}>
                    No teachers added yet.
                  </td>
                </tr>
              ) : (
                rows.map((teacher) => {
                  const assignments = assignmentRows.filter((row) => row.teacherId === teacher.id)
                  return (
                    <tr key={teacher.id}>
                      <td className={`${tableCellClass} font-mono text-xs`}>{teacher.employeeCode}</td>
                      <td className={tableCellClass}>
                        <span className="font-medium">{teacher.fullName}</span>
                        {teacher.userId ? null : <span className="block text-xs text-muted-foreground">No sign-in account</span>}
                      </td>
                      <td className={tableCellClass}>{teacher.specialization ?? 'Not recorded'}</td>
                      <td className={tableCellClass}>
                        {assignments.length === 0 ? (
                          <Link href="/classes?view=assign-subject" className="text-xs text-primary underline-offset-4 hover:underline">
                            Assign in Classes
                          </Link>
                        ) : (
                          <ul className="grid gap-0.5 text-xs">
                            {assignments.map((assignment) => (
                              <li key={`${assignment.className}-${assignment.section}-${assignment.subjectName}`}>
                                {assignment.className} {assignment.section} · {assignment.subjectName}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <form action={deleteTeacher}>
                          <input type="hidden" name="teacherId" value={teacher.id} />
                          <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                            Remove
                          </Button>
                        </form>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
