import { BarChartPanel } from '@/components/bar-chart-panel'
import { buttonStyles } from '@/components/button-styles'
import { PageHeader } from '@/components/page-header'
import { attendanceRateByClass, averageScoreBySubject, recentActivity } from '@/lib/reports'
import { requireRole } from '@/lib/session'
import { panelClass, tableCellClass, tableHeadClass } from '@/lib/ui'

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requireRole(['admin'])
  const { view } = await searchParams
  const activeView = view === 'scores' || view === 'activity' ? view : 'attendance'

  const [attendanceByClass, subjectAverages, activity] = await Promise.all([
    activeView === 'attendance' ? attendanceRateByClass() : Promise.resolve([]),
    activeView === 'scores' ? averageScoreBySubject() : Promise.resolve([]),
    activeView === 'activity' ? recentActivity(25) : Promise.resolve([]),
  ])

  const attendanceData = attendanceByClass.map((row) => ({ label: row.label, value: row.rate }))
  const scoreData = subjectAverages.map((row) => ({ label: row.subject, value: row.average }))

  const titles: Record<typeof activeView, string> = {
    attendance: 'Attendance rate by class',
    scores: 'Average score by subject',
    activity: 'Recent activity',
  }

  return (
    <div className="grid gap-8">
      <PageHeader title={titles[activeView]} description="Attendance and academic performance across the school." />

      {activeView === 'attendance' ? (
        <section aria-labelledby="attendance-chart-heading" className={`${panelClass} grid gap-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="attendance-chart-heading" className="font-medium">
              Attendance by class
            </h2>
            <a href="/api/reports/export?type=attendance" className={buttonStyles('outline', 'sm')}>
              Download attendance CSV
            </a>
          </div>
          {attendanceData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attendance has been recorded yet.</p>
          ) : (
            <BarChartPanel
              data={attendanceData}
              seriesLabel="Attendance rate"
              description={`Attendance rate for ${attendanceData.length} classes, where present or late counts as attended.`}
            />
          )}
        </section>
      ) : null}

      {activeView === 'scores' ? (
        <section aria-labelledby="score-chart-heading" className={`${panelClass} grid gap-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="score-chart-heading" className="font-medium">
              Average score by subject
            </h2>
            <a href="/api/reports/export?type=grades" className={buttonStyles('outline', 'sm')}>
              Download grades CSV
            </a>
          </div>
          {scoreData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No published results yet.</p>
          ) : (
            <BarChartPanel
              data={scoreData}
              seriesLabel="Average score"
              description={`Average published score for ${scoreData.length} subjects.`}
            />
          )}
        </section>
      ) : null}

      {activeView === 'activity' ? (
        <section aria-labelledby="activity-heading" className="grid gap-4">
          <h2 id="activity-heading" className="font-medium">
            Recent activity
          </h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[520px] border-collapse">
              <caption className="sr-only">Recent activity</caption>
              <thead className="bg-muted/50">
                <tr>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>When</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Action</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Record</th>
                  <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Details</th>
                </tr>
              </thead>
              <tbody>
                {activity.length === 0 ? (
                  <tr>
                    <td colSpan={4} className={`${tableCellClass} text-center text-muted-foreground`}>
                      No activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  activity.map((entry) => (
                    <tr key={entry.id}>
                      <td className={`${tableCellClass} whitespace-nowrap`}>
                        <time dateTime={entry.createdAt.toISOString()}>{entry.createdAt.toLocaleString('en-GB')}</time>
                      </td>
                      <td className={`${tableCellClass} font-mono text-xs`}>{entry.action}</td>
                      <td className={tableCellClass}>{entry.entityType}</td>
                      <td className={tableCellClass}>{entry.details ?? ''}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}
