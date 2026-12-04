import Link from 'next/link'
import { AnnouncementList } from '@/components/announcement-list'
import { ResultsTable } from '@/components/results-table'
import { StatCard } from '@/components/stat-card'
import { UnlinkedNotice } from '@/components/unlinked-notice'
import { attendanceRate } from '@/lib/grading'
import {
  attendanceTotalsForStudents,
  getClassSummary,
  getStudentProfile,
  listAnnouncementsFor,
  publishedResultsForStudents,
} from '@/lib/queries'
import type { CurrentUser } from '@/lib/session'
import { panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export async function StudentOverview({ user, view }: { user: CurrentUser; view?: string }) {
  const profile = await getStudentProfile(user.id)
  if (!profile) return <UnlinkedNotice />
  const activeView = view === 'subjects' || view === 'results' ? view : 'summary'

  const [classSummary, totals, results, announcements] = await Promise.all([
    profile.classId ? getClassSummary(profile.classId) : Promise.resolve(null),
    attendanceTotalsForStudents([profile.id]),
    publishedResultsForStudents([profile.id]),
    listAnnouncementsFor('student', 3),
  ])

  const myTotals = totals.get(profile.id) ?? { present: 0, late: 0, total: 0 }
  const classLabel = classSummary ? `${classSummary.name} ${classSummary.section}` : 'Not assigned'

  return (
    <div className="grid gap-6">
      {activeView === 'summary' ? (
        <>
          <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <StatCard
              label="Class"
              value={classLabel}
              hint={classSummary?.classTeacherName ? `Class teacher: ${classSummary.classTeacherName}` : undefined}
            />
            <StatCard
              label="Attendance"
              value={myTotals.total > 0 ? `${attendanceRate(myTotals)}%` : 'No records'}
              hint="Present or late"
            />
            <StatCard label="Published results" value={results.length} />
          </section>

          <section className={`${panelClass} grid content-start gap-4 p-5`}>
            <h2 className="font-medium">Announcements</h2>
            <AnnouncementList items={announcements} currentUserId={user.id} isAdmin={false} emptyMessage="Nothing new right now." />
          </section>
        </>
      ) : null}

      {activeView === 'subjects' ? (
        <section className={`${panelClass} grid gap-4 p-5`} aria-labelledby="student-subjects-heading">
          <h2 id="student-subjects-heading" className="font-medium">
            Your subjects and teachers
          </h2>
          {!classSummary || classSummary.subjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No subjects are assigned to your class yet.</p>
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
        </section>
      ) : null}

      {activeView === 'results' ? (
        <section className={`${panelClass} grid gap-4 p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">Recent results</h2>
            <Link href="/results" className="text-xs text-primary underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
          <ResultsTable rows={results.slice(0, 5)} />
        </section>
      ) : null}
    </div>
  )
}
