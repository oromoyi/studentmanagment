import { and, eq } from 'drizzle-orm'
import { saveAttendance } from '@/actions/teaching'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { attendance } from '@/lib/db/schema'
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, type AttendanceStatus } from '@/lib/constants'
import { isValidIsoDate } from '@/lib/forms'
import { listClassStudents, listManageableClassSubjects } from '@/lib/queries'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classSubjectId?: string; date?: string }>
}) {
  const actor = await requireRole(['admin', 'teacher'])
  const params = await searchParams
  const date = params.date && isValidIsoDate(params.date) ? params.date : new Date().toISOString().slice(0, 10)

  const assignments = await listManageableClassSubjects(actor)
  const selected = assignments.find((row) => String(row.id) === params.classSubjectId)

  const roster = selected ? await listClassStudents(selected.classId) : []
  const existingRecords = selected
    ? await db
        .select({ studentId: attendance.studentId, status: attendance.status })
        .from(attendance)
        .where(and(eq(attendance.classSubjectId, selected.id), eq(attendance.attendanceDate, date)))
    : []
  const savedStatus = new Map(existingRecords.map((record) => [record.studentId, record.status]))

  return (
    <div className="grid gap-8">
      <PageHeader title="Attendance" description="Choose a class and subject, then mark each student for the day." />

      <section className={`${panelClass} grid gap-4 p-5`} aria-labelledby="register-picker-heading">
        <h2 id="register-picker-heading" className="font-medium">
          Open a register
        </h2>
        {assignments.length === 0 ? (
          <p className="text-sm text-muted-foreground">You are not assigned to any class subjects yet.</p>
        ) : (
          <form
            key={`${selected?.id ?? ''}-${date}`}
            action="/attendance"
            method="get"
            className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"
          >
            <Field label="Class and subject">
              <select name="classSubjectId" defaultValue={selected?.id ?? ''} required className={inputClass}>
                <option value="" disabled>
                  Choose a class and subject
                </option>
                {assignments.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.className} {row.section} · {row.subjectName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input name="date" type="date" defaultValue={date} required className={inputClass} />
            </Field>
            <Button type="submit" variant="outline">
              Open register
            </Button>
          </form>
        )}
      </section>

      {selected && roster.length === 0 ? (
        <p className="text-sm text-muted-foreground">No students are assigned to this class yet.</p>
      ) : null}

      {selected && roster.length > 0 ? (
        <section aria-labelledby="register-heading" className="grid gap-4">
          <h2 id="register-heading" className="font-medium">
            {selected.className} {selected.section} · {selected.subjectName} on {date}
          </h2>
          <ActionForm
            key={`${selected.id}-${date}`}
            action={saveAttendance}
            submitLabel="Save attendance"
            resetOnSuccess={false}
          >
            <input type="hidden" name="classSubjectId" value={selected.id} />
            <input type="hidden" name="attendanceDate" value={date} />
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[440px] border-collapse">
                <caption className="sr-only">Attendance for {selected.subjectName} on {date}</caption>
                <thead className="bg-muted/50">
                  <tr>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Student</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Code</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((student) => {
                    const current = (savedStatus.get(student.id) ?? 'present') as AttendanceStatus
                    return (
                      <tr key={student.id}>
                        <td className={tableCellClass}>{student.fullName}</td>
                        <td className={`${tableCellClass} font-mono text-xs`}>{student.studentCode}</td>
                        <td className={tableCellClass}>
                          <select
                            name={`status-${student.id}`}
                            defaultValue={current}
                            aria-label={`Attendance status for ${student.fullName}`}
                            className={inputClass}
                          >
                            {ATTENDANCE_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {ATTENDANCE_LABELS[status]}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </ActionForm>
        </section>
      ) : null}
    </div>
  )
}
