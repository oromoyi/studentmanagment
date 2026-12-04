import Link from 'next/link'
import { notFound } from 'next/navigation'
import { asc, eq } from 'drizzle-orm'
import {
  linkParentToStudent,
  linkStudentAccount,
  unlinkParentFromStudent,
  updateStudent,
} from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { classes, parentStudents, parents, students } from '@/lib/db/schema'
import { STUDENT_STATUSES } from '@/lib/constants'
import { attendanceRate } from '@/lib/grading'
import { attendanceTotalsForStudents, getClassSummary } from '@/lib/queries'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(['admin'])
  const { id } = await params
  const studentId = Number(id)
  if (!Number.isInteger(studentId) || studentId <= 0) notFound()

  const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1)
  if (!student) notFound()

  const [classOptions, parentOptions, linkedParents, totals, classSummary] = await Promise.all([
    db
      .select({ id: classes.id, name: classes.name, section: classes.section })
      .from(classes)
      .orderBy(asc(classes.name), asc(classes.section)),
    db.select({ id: parents.id, fullName: parents.fullName }).from(parents).orderBy(asc(parents.fullName)),
    db
      .select({
        parentId: parents.id,
        fullName: parents.fullName,
        phone: parents.phone,
        relationship: parentStudents.relationship,
      })
      .from(parentStudents)
      .innerJoin(parents, eq(parentStudents.parentId, parents.id))
      .where(eq(parentStudents.studentId, studentId)),
    attendanceTotalsForStudents([studentId]),
    student.classId ? getClassSummary(student.classId) : Promise.resolve(null),
  ])

  const attendance = totals.get(studentId) ?? { present: 0, late: 0, total: 0 }

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <Link href="/students" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to students
        </Link>
        <PageHeader title={student.fullName} description={`Student code ${student.studentCode}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section className={`${panelClass} grid gap-5 p-5`} aria-labelledby="profile-heading">
          <h2 id="profile-heading" className="font-medium">
            Profile and class
          </h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Date of birth</dt>
            <dd>{student.dateOfBirth ?? 'Not recorded'}</dd>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{student.phone ?? 'Not recorded'}</dd>
            <dt className="text-muted-foreground">Address</dt>
            <dd className="text-pretty">{student.address ?? 'Not recorded'}</dd>
            <dt className="text-muted-foreground">Sign-in account</dt>
            <dd>{student.userId ? 'Linked' : 'Not linked'}</dd>
          </dl>

          <ActionForm
            key={`${student.classId ?? ''}-${student.status}`}
            action={updateStudent}
            submitLabel="Save changes"
          >
            <input type="hidden" name="studentId" value={student.id} />
            <Field label="Class">
              <select name="classId" defaultValue={student.classId ?? ''} className={inputClass}>
                <option value="">No class yet</option>
                {classOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} {option.section}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select name="status" defaultValue={student.status} className={`${inputClass} capitalize`}>
                {STUDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </Field>
          </ActionForm>

          {student.userId ? null : (
            <div className="grid gap-3 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Link an existing account by email, or enter an initial password to open a new account for this student.
              </p>
              <ActionForm action={linkStudentAccount} submitLabel="Save account">
                <input type="hidden" name="studentId" value={student.id} />
                <Field label="Account email">
                  <input name="accountEmail" type="email" required autoComplete="off" className={inputClass} />
                </Field>
                <Field label="Initial password" hint="Optional (8+ chars). Fill in to open a new account directly.">
                  <input name="accountPassword" type="password" minLength={8} autoComplete="new-password" className={inputClass} />
                </Field>
              </ActionForm>
            </div>
          )}
        </section>

        <div className="grid content-start gap-6">
          <StatCard
            label="Attendance"
            value={attendance.total > 0 ? `${attendanceRate(attendance)}%` : 'No records'}
            hint={`${attendance.total} records (present or late counts as attended)`}
          />

          <section className={`${panelClass} grid gap-4 p-5`} aria-labelledby="subjects-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="subjects-heading" className="font-medium">
                Subjects and teachers
              </h2>
              <Link href="/classes" className="text-xs text-primary underline-offset-4 hover:underline">
                Manage classes
              </Link>
            </div>
            {!classSummary ? (
              <p className="text-sm text-muted-foreground">
                Assign a class on the left to link this student to its subjects and teachers.
              </p>
            ) : (
              <div className="grid gap-3">
                <p className="text-sm text-muted-foreground">
                  Class: <span className="font-medium text-foreground">{classSummary.name} {classSummary.section}</span>
                  {' · '}Class teacher:{' '}
                  <span className="font-medium text-foreground">
                    {classSummary.classTeacherName ?? 'Not assigned'}
                  </span>
                </p>
                {classSummary.subjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No subjects are assigned to {classSummary.name} {classSummary.section} yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full border-collapse">
                      <thead className="bg-muted/50">
                        <tr>
                          <th scope="col" className={`${tableHeadClass} px-3 py-2`}>Subject</th>
                          <th scope="col" className={`${tableHeadClass} px-3 py-2`}>Teacher</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classSummary.subjects.map((item) => (
                          <tr key={item.id}>
                            <td className={tableCellClass}>
                              <span className="font-medium">{item.subjectName}</span>{' '}
                              <span className="font-mono text-xs text-muted-foreground">{item.subjectCode}</span>
                            </td>
                            <td className={tableCellClass}>
                              {item.teacherName ?? <span className="text-muted-foreground">Not assigned</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className={`${panelClass} grid gap-4 p-5`} aria-labelledby="parents-heading">
            <h2 id="parents-heading" className="font-medium">
              Parents and guardians
            </h2>
            {linkedParents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No parent is linked to this student yet.</p>
            ) : (
              <ul className="grid gap-2">
                {linkedParents.map((link) => (
                  <li key={link.parentId} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <div className="text-sm">
                      <p className="font-medium">{link.fullName}</p>
                      <p className="text-muted-foreground">
                        {link.relationship}
                        {link.phone ? ` · ${link.phone}` : ''}
                      </p>
                    </div>
                    <form action={unlinkParentFromStudent}>
                      <input type="hidden" name="parentId" value={link.parentId} />
                      <input type="hidden" name="studentId" value={student.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                        Unlink
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <ActionForm action={linkParentToStudent} submitLabel="Link parent" className="grid gap-3 border-t pt-4">
              <input type="hidden" name="studentId" value={student.id} />
              <Field label="Parent">
                <select name="parentId" defaultValue="" required className={inputClass}>
                  <option value="" disabled>
                    Choose a parent
                  </option>
                  {parentOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.fullName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Relationship">
                <input name="relationship" required defaultValue="guardian" className={inputClass} />
              </Field>
            </ActionForm>
          </section>
        </div>
      </div>
    </div>
  )
}
