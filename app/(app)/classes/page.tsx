import Link from 'next/link'
import { asc, desc, eq } from 'drizzle-orm'
import { assignStudentToClass, assignSubjectToClass, createAcademicYear, createClass, createSubject } from '@/actions/people'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { db } from '@/lib/db'
import { academicYears, classSubjects, classes, students, subjects, teachers } from '@/lib/db/schema'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass } from '@/lib/ui'

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireRole(['admin'])
  const { view } = await searchParams
  const activeView =
    view === 'setup' || view === 'assign-subject' || view === 'assign-student' ? view : 'list'

  const [years, subjectRows, teacherRows, classRows, assignmentRows, studentRows] = await Promise.all([
    db.select().from(academicYears).orderBy(desc(academicYears.startDate)),
    db.select().from(subjects).orderBy(asc(subjects.name)),
    db.select({ id: teachers.id, fullName: teachers.fullName }).from(teachers).orderBy(asc(teachers.fullName)),
    db
      .select({
        id: classes.id,
        name: classes.name,
        section: classes.section,
        academicYearName: academicYears.name,
        classTeacherName: teachers.fullName,
      })
      .from(classes)
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .leftJoin(teachers, eq(classes.classTeacherId, teachers.id))
      .orderBy(asc(classes.name), asc(classes.section)),
    db
      .select({
        classId: classSubjects.classId,
        subjectName: subjects.name,
        teacherName: teachers.fullName,
      })
      .from(classSubjects)
      .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
      .leftJoin(teachers, eq(classSubjects.teacherId, teachers.id))
      .orderBy(asc(subjects.name)),
    db
      .select({
        id: students.id,
        fullName: students.fullName,
        studentCode: students.studentCode,
        classId: students.classId,
      })
      .from(students)
      .orderBy(asc(students.fullName)),
  ])

  const descriptions: Record<typeof activeView, string> = {
    list: 'Browse classes, class teachers, assigned subjects, and enrolled students.',
    setup: 'Create academic years, subjects, and classes.',
    'assign-subject': 'Assign a subject and teacher to a class.',
    'assign-student': 'Enroll or move a student into a class.',
  }
  const titles: Record<typeof activeView, string> = {
    list: 'Class directory',
    setup: 'Years, subjects & classes',
    'assign-subject': 'Assign subject teacher',
    'assign-student': 'Assign student to class',
  }

  return (
    <div className="grid gap-8">
      <PageHeader title={titles[activeView]} description={descriptions[activeView]} />

      {activeView === 'setup' ? (
        <section id="setup-heading" className="grid gap-6 lg:grid-cols-3" aria-label="Setup forms">
        <div className={`${panelClass} grid content-start gap-4 p-5`}>
          <h2 className="font-medium">Academic year</h2>
          <ActionForm action={createAcademicYear} submitLabel="Save year">
            <Field label="Name" hint="For example 2026/2027">
              <input name="name" required className={inputClass} />
            </Field>
            <Field label="Start date">
              <input name="startDate" type="date" required className={inputClass} />
            </Field>
            <Field label="End date">
              <input name="endDate" type="date" required className={inputClass} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input name="isCurrent" type="checkbox" className="size-4 accent-primary" />
              Make this the current year
            </label>
          </ActionForm>
          <ul className="grid gap-1 border-t pt-3 text-sm text-muted-foreground">
            {years.map((year) => (
              <li key={year.id} className="flex justify-between gap-2">
                <span>{year.name}</span>
                {year.isCurrent ? <span className="font-medium text-primary">Current</span> : null}
              </li>
            ))}
          </ul>
        </div>

        <div className={`${panelClass} grid content-start gap-4 p-5`}>
          <h2 className="font-medium">Subject</h2>
          <ActionForm action={createSubject} submitLabel="Add subject">
            <Field label="Subject name">
              <input name="name" required className={inputClass} />
            </Field>
            <Field label="Code">
              <input name="code" required className={inputClass} />
            </Field>
          </ActionForm>
          <ul className="flex flex-wrap gap-2 border-t pt-3 text-sm">
            {subjectRows.map((subject) => (
              <li key={subject.id} className="rounded-full bg-muted px-2.5 py-0.5">
                {subject.name}
              </li>
            ))}
          </ul>
        </div>

        <div className={`${panelClass} grid content-start gap-4 p-5`}>
          <h2 className="font-medium">Class</h2>
          <ActionForm action={createClass} submitLabel="Create class">
            <Field label="Class name" hint="For example Grade 10">
              <input name="name" required className={inputClass} />
            </Field>
            <Field label="Section">
              <input name="section" required className={inputClass} />
            </Field>
            <Field label="Academic year">
              <select name="academicYearId" required defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Choose a year
                </option>
                {years.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Class teacher">
              <select name="classTeacherId" defaultValue="" className={inputClass}>
                <option value="">Not assigned</option>
                {teacherRows.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.fullName}
                  </option>
                ))}
              </select>
            </Field>
          </ActionForm>
        </div>
        </section>
      ) : null}

      {activeView === 'assign-subject' ? (
        <section className={`${panelClass} grid max-w-3xl gap-4 p-5`} aria-labelledby="assign-heading">
        <h2 id="assign-heading" className="font-medium">
          Assign a subject to a class
        </h2>
        <ActionForm action={assignSubjectToClass} submitLabel="Assign subject" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
          <Field label="Class">
            <select name="classId" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Choose a class
              </option>
              {classRows.map((classRow) => (
                <option key={classRow.id} value={classRow.id}>
                  {classRow.name} {classRow.section} ({classRow.academicYearName})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject">
            <select name="subjectId" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Choose a subject
              </option>
              {subjectRows.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Teacher">
            <select name="teacherId" defaultValue="" className={inputClass}>
              <option value="">Not assigned</option>
              {teacherRows.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </option>
              ))}
            </select>
          </Field>
        </ActionForm>
        </section>
      ) : null}

      {activeView === 'assign-student' ? (
        <section className={`${panelClass} grid max-w-2xl gap-4 p-5`} aria-labelledby="assign-student-heading">
        <h2 id="assign-student-heading" className="font-medium">
          Assign a student to a class
        </h2>
        <ActionForm
          action={assignStudentToClass}
          submitLabel="Assign student"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"
        >
          <Field label="Student">
            <select name="studentId" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Choose a student
              </option>
              {studentRows.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.fullName} ({student.studentCode})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Class">
            <select name="classId" defaultValue="" className={inputClass}>
              <option value="">Unassigned</option>
              {classRows.map((classRow) => (
                <option key={classRow.id} value={classRow.id}>
                  {classRow.name} {classRow.section} ({classRow.academicYearName})
                </option>
              ))}
            </select>
          </Field>
        </ActionForm>
        </section>
      ) : null}

      {activeView === 'list' ? (
        <section aria-labelledby="class-list-heading" className="grid gap-4">
        <h2 id="class-list-heading" className="font-medium">
          Classes
        </h2>
        {classRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No classes yet. Create one above.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {classRows.map((classRow) => {
              const assignments = assignmentRows.filter((row) => row.classId === classRow.id)
              const enrolledStudents = studentRows.filter((student) => student.classId === classRow.id)
              return (
                <article key={classRow.id} className={`${panelClass} grid gap-3 p-5`}>
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium">
                      {classRow.name} {classRow.section}
                    </h3>
                    <span className="text-xs text-muted-foreground">{classRow.academicYearName}</span>
                  </header>
                  <p className="text-sm text-muted-foreground">
                    Class teacher: {classRow.classTeacherName ?? 'Not assigned'}
                  </p>
                  {assignments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No subjects assigned yet.</p>
                  ) : (
                    <ul className="grid gap-1.5 border-t pt-3 text-sm">
                      {assignments.map((assignment) => (
                        <li key={`${classRow.id}-${assignment.subjectName}`} className="flex justify-between gap-3">
                          <span>{assignment.subjectName}</span>
                          <span className="text-muted-foreground">{assignment.teacherName ?? 'No teacher'}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="grid gap-1.5 border-t pt-3 text-sm">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Students ({enrolledStudents.length})
                    </p>
                    {enrolledStudents.length === 0 ? (
                      <p className="text-muted-foreground">No students enrolled yet.</p>
                    ) : (
                      <ul className="flex flex-wrap gap-2">
                        {enrolledStudents.map((student) => (
                          <li key={student.id}>
                            <Link
                              href={`/students/${student.id}`}
                              className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs text-primary underline-offset-4 hover:underline"
                            >
                              {student.fullName}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
        </section>
      ) : null}
    </div>
  )
}
