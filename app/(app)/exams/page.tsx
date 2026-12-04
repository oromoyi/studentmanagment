import Link from 'next/link'
import { desc, eq, inArray, sql } from 'drizzle-orm'
import { createExam, deleteExam, setExamPublished } from '@/actions/teaching'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { buttonStyles } from '@/components/button-styles'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { classSubjects, classes, exams, subjects } from '@/lib/db/schema'
import { listManageableClassSubjects } from '@/lib/queries'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function ExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ classSubjectId?: string; view?: string }>
}) {
  const actor = await requireRole(['admin', 'teacher'])
  const params = await searchParams
  const isCreate = params.view === 'create'
  const assignments = await listManageableClassSubjects(actor)
  const selectedAssignment = assignments.find((row) => String(row.id) === params.classSubjectId)
  const assignmentIds = assignments.map((row) => row.id)

  const examRows =
    isCreate || assignmentIds.length === 0
      ? []
      : await db
          .select({
            id: exams.id,
            title: exams.title,
            term: exams.term,
            examDate: exams.examDate,
            maxMarks: exams.maxMarks,
            isPublished: exams.isPublished,
            subjectName: subjects.name,
            className: classes.name,
            section: classes.section,
            resultCount: sql<number>`(select count(*)::int from exam_results er where er.exam_id = ${exams.id})`,
          })
          .from(exams)
          .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
          .innerJoin(classes, eq(classSubjects.classId, classes.id))
          .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
          .where(inArray(exams.classSubjectId, assignmentIds))
          .orderBy(desc(exams.examDate))

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isCreate ? 'Create exam' : 'Exams and marks'}
        description={
          isCreate
            ? 'Create an exam for one of your assigned subjects.'
            : 'Open an exam to enter or update student scores, and publish results.'
        }
      />

      {isCreate ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="create-exam-heading">
          <h2 id="create-exam-heading" className="font-medium">
            Exam details
          </h2>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">You need a subject assignment before you can create an exam.</p>
          ) : (
            <ActionForm key={selectedAssignment?.id ?? 'none'} action={createExam} submitLabel="Create exam">
              <Field label="Class and subject">
                <select name="classSubjectId" required defaultValue={selectedAssignment?.id ?? ''} className={inputClass}>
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
              <Field label="Exam title">
                <input name="title" required minLength={2} className={inputClass} />
              </Field>
              <Field label="Term">
                <input name="term" required className={inputClass} placeholder="Term 1" />
              </Field>
              <Field label="Exam date">
                <input name="examDate" type="date" required className={inputClass} />
              </Field>
              <Field label="Maximum marks">
                <input name="maxMarks" type="number" min={1} max={1000} step={1} defaultValue={100} required className={inputClass} />
              </Field>
            </ActionForm>
          )}
          <Link href="/attendance" className={buttonStyles('ghost', 'sm')}>
            Go to attendance
          </Link>
        </section>
      ) : (
        <section aria-labelledby="exam-list-heading" className="grid gap-4">
          <h2 id="exam-list-heading" className="font-medium">
            {examRows.length} {examRows.length === 1 ? 'exam' : 'exams'}
          </h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[680px] border-collapse">
              <caption className="sr-only">Exams</caption>
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Exam</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Class and subject</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Date</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Status</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {examRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`${tableCellClass} text-center text-muted-foreground`}>
                      No exams yet. Create one for a subject you teach.
                    </td>
                  </tr>
                ) : (
                  examRows.map((exam) => (
                    <tr key={exam.id}>
                      <td className={tableCellClass}>
                        <Link href={`/exams/${exam.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                          {exam.title}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {exam.term} · out of {exam.maxMarks} · {exam.resultCount} marks entered
                        </span>
                      </td>
                      <td className={tableCellClass}>
                        {exam.className} {exam.section} · {exam.subjectName}
                      </td>
                      <td className={`${tableCellClass} whitespace-nowrap`}>{exam.examDate}</td>
                      <td className={tableCellClass}>
                        <span className={exam.isPublished ? 'font-medium text-primary' : 'text-muted-foreground'}>
                          {exam.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <div className="flex justify-end gap-1">
                          <Link href={`/exams/${exam.id}`} className={buttonStyles('outline', 'sm')}>
                            {exam.resultCount > 0 ? 'Update scores' : 'Enter scores'}
                          </Link>
                          <form action={setExamPublished}>
                            <input type="hidden" name="examId" value={exam.id} />
                            <input type="hidden" name="publish" value={exam.isPublished ? 'false' : 'true'} />
                            <Button type="submit" variant="ghost" size="sm">
                              {exam.isPublished ? 'Unpublish' : 'Publish'}
                            </Button>
                          </form>
                          <form action={deleteExam}>
                            <input type="hidden" name="examId" value={exam.id} />
                            <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                              Delete
                            </Button>
                          </form>
                        </div>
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
