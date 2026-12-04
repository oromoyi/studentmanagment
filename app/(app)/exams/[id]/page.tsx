import Link from 'next/link'
import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { saveMarks, setExamPublished } from '@/actions/teaching'
import { ActionForm } from '@/components/action-form'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { classSubjects, classes, examResults, exams, subjects } from '@/lib/db/schema'
import { gradeFor, percentageOf } from '@/lib/grading'
import { canManageExam } from '@/lib/permissions'
import { listClassStudents } from '@/lib/queries'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function ExamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireRole(['admin', 'teacher'])
  const { id } = await params
  const examId = Number(id)
  if (!Number.isInteger(examId) || examId <= 0) notFound()
  if (!(await canManageExam(actor, examId))) notFound()

  const [exam] = await db
    .select({
      id: exams.id,
      title: exams.title,
      term: exams.term,
      examDate: exams.examDate,
      maxMarks: exams.maxMarks,
      isPublished: exams.isPublished,
      classId: classes.id,
      className: classes.name,
      section: classes.section,
      subjectName: subjects.name,
    })
    .from(exams)
    .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .where(eq(exams.id, examId))
    .limit(1)
  if (!exam) notFound()

  const [roster, results] = await Promise.all([
    listClassStudents(exam.classId),
    db
      .select({ studentId: examResults.studentId, marks: examResults.marks, remarks: examResults.remarks })
      .from(examResults)
      .where(eq(examResults.examId, examId)),
  ])
  const savedResults = new Map(results.map((result) => [result.studentId, result]))

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <Link href="/exams" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to exams
        </Link>
        <PageHeader
          title={exam.title}
          description={`${exam.className} ${exam.section} · ${exam.subjectName} · ${exam.term} · ${exam.examDate} · out of ${exam.maxMarks}`}
        />
      </div>

      <section aria-labelledby="marks-heading" className={`${panelClass} grid gap-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-0.5">
            <h2 id="marks-heading" className="font-medium">
              Student scores
            </h2>
            <p className="text-xs text-muted-foreground">
              {exam.isPublished
                ? 'Published — students and parents can see these results.'
                : 'Draft — students cannot see these scores until you click Publish results.'}
            </p>
          </div>
          <form action={setExamPublished}>
            <input type="hidden" name="examId" value={exam.id} />
            <input type="hidden" name="publish" value={exam.isPublished ? 'false' : 'true'} />
            <Button type="submit" variant={exam.isPublished ? 'outline' : 'default'}>
              {exam.isPublished ? 'Unpublish results' : 'Publish results'}
            </Button>
          </form>
        </div>

        {roster.length === 0 ? (
          <p className="text-sm text-muted-foreground">No students are assigned to this class yet.</p>
        ) : (
          <ActionForm action={saveMarks} submitLabel="Save scores" resetOnSuccess={false}>
            <input type="hidden" name="examId" value={exam.id} />
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[600px] border-collapse">
                <caption className="sr-only">Marks for {exam.title}</caption>
                <thead className="bg-muted/50">
                  <tr>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Student</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Code</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Score (of {exam.maxMarks})</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Grade</th>
                    <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((student) => {
                    const saved = savedResults.get(student.id)
                    const percentage = saved ? percentageOf(Number(saved.marks), exam.maxMarks) : null
                    return (
                      <tr key={student.id}>
                        <td className={tableCellClass}>{student.fullName}</td>
                        <td className={`${tableCellClass} font-mono text-xs`}>{student.studentCode}</td>
                        <td className={tableCellClass}>
                          <input
                            type="number"
                            name={`marks-${student.id}`}
                            min={0}
                            max={exam.maxMarks}
                            step="0.01"
                            defaultValue={saved?.marks ?? ''}
                            aria-label={`Marks for ${student.fullName}`}
                            className={`${inputClass} w-28`}
                          />
                        </td>
                        <td className={`${tableCellClass} whitespace-nowrap tabular-nums text-muted-foreground`}>
                          {percentage === null ? '—' : `${percentage}% (${gradeFor(percentage)})`}
                        </td>
                        <td className={tableCellClass}>
                          <input
                            type="text"
                            name={`remarks-${student.id}`}
                            defaultValue={saved?.remarks ?? ''}
                            placeholder="Optional"
                            aria-label={`Remarks for ${student.fullName}`}
                            className={`${inputClass} min-w-36`}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Leave a score empty to skip that student. Re-saving updates existing scores.</p>
          </ActionForm>
        )}
      </section>
    </div>
  )
}
