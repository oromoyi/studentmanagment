import Link from 'next/link'
import { asc, eq, ilike, or, sql } from 'drizzle-orm'
import { createStudent, deleteStudent } from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { classes, students, teachers } from '@/lib/db/schema'
import { STUDENT_STATUSES } from '@/lib/constants'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; view?: string }> }) {
  await requireRole(['admin'])
  const { q, view } = await searchParams
  const isAdd = view === 'add'
  const term = q?.trim() ?? ''

  const [rows, classOptions] = await Promise.all([
    isAdd
      ? Promise.resolve([])
      : db
          .select({
            id: students.id,
            studentCode: students.studentCode,
            fullName: students.fullName,
            status: students.status,
            userId: students.userId,
            className: classes.name,
            section: classes.section,
            classTeacherName: teachers.fullName,
            subjectCount: sql<number>`coalesce((select count(*)::int from class_subjects cs where cs.class_id = ${students.classId}), 0)`,
          })
          .from(students)
          .leftJoin(classes, eq(students.classId, classes.id))
          .leftJoin(teachers, eq(classes.classTeacherId, teachers.id))
          .where(
            term ? or(ilike(students.fullName, `%${term}%`), ilike(students.studentCode, `%${term}%`)) : undefined,
          )
          .orderBy(asc(students.fullName)),
    isAdd
      ? db
          .select({ id: classes.id, name: classes.name, section: classes.section })
          .from(classes)
          .orderBy(asc(classes.name), asc(classes.section))
      : Promise.resolve([]),
  ])

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isAdd ? 'Add student' : 'Students'}
        description={
          isAdd
            ? 'Create a new student profile and optionally open or link a sign-in account.'
            : 'Find students, assign classes, and manage their records.'
        }
      />

      {isAdd ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="add-student-heading">
          <h2 id="add-student-heading" className="font-medium">
            Student details
          </h2>
          <ActionForm action={createStudent} submitLabel="Add student">
            <Field label="Student code">
              <input name="studentCode" required className={inputClass} />
            </Field>
            <Field label="Full name">
              <input name="fullName" required minLength={2} className={inputClass} />
            </Field>
            <Field label="Date of birth">
              <input name="dateOfBirth" type="date" className={inputClass} />
            </Field>
            <Field label="Gender">
              <select name="gender" defaultValue="" className={inputClass}>
                <option value="">Not specified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Class">
              <select name="classId" defaultValue="" className={inputClass}>
                <option value="">No class yet</option>
                {classOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} {option.section}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Phone">
              <input name="phone" type="tel" className={inputClass} />
            </Field>
            <Field label="Address">
              <input name="address" className={inputClass} />
            </Field>
            <Field label="Sign-in email" hint="Optional. Links to an existing account, or opens a new one if you set a password.">
              <input name="accountEmail" type="email" className={inputClass} />
            </Field>
            <Field label="Initial password" hint="Optional (8+ chars). Fill in to open a new sign-in account directly.">
              <input name="accountPassword" type="password" minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
          </ActionForm>
          <p className="text-xs text-muted-foreground">
            Statuses: {STUDENT_STATUSES.join(', ')}. Change a student&apos;s status on their profile.
          </p>
        </section>
      ) : (
        <section aria-labelledby="student-list-heading" className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="student-list-heading" className="font-medium">
              {rows.length} {rows.length === 1 ? 'student' : 'students'}
            </h2>
            <form action="/students" role="search" className="flex items-center gap-2">
              <label className="sr-only" htmlFor="student-search">
                Search students
              </label>
              <input
                id="student-search"
                name="q"
                type="search"
                defaultValue={term}
                placeholder="Name or code"
                className={`${inputClass} w-56`}
              />
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[560px] border-collapse">
              <caption className="sr-only">Students</caption>
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Code</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Name</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Class</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Status</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`${tableCellClass} text-center text-muted-foreground`}>
                      No students match this view.
                    </td>
                  </tr>
                ) : (
                  rows.map((student) => (
                    <tr key={student.id}>
                      <td className={`${tableCellClass} font-mono text-xs`}>{student.studentCode}</td>
                      <td className={tableCellClass}>
                        <Link href={`/students/${student.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                          {student.fullName}
                        </Link>
                        {student.userId ? null : (
                          <span className="block text-xs text-muted-foreground">No sign-in account</span>
                        )}
                      </td>
                      <td className={tableCellClass}>
                        {student.className ? (
                          <div>
                            <span>
                              {student.className} {student.section}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {student.subjectCount} {student.subjectCount === 1 ? 'subject' : 'subjects'}
                              {student.classTeacherName ? ` · ${student.classTeacherName}` : ''}
                            </span>
                          </div>
                        ) : (
                          'Unassigned'
                        )}
                      </td>
                      <td className={`${tableCellClass} capitalize`}>{student.status}</td>
                      <td className={`${tableCellClass} text-right`}>
                        <form action={deleteStudent}>
                          <input type="hidden" name="studentId" value={student.id} />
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
        </section>
      )}
    </div>
  )
}
