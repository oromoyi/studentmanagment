import { count } from 'drizzle-orm'
import { AnnouncementList } from '@/components/announcement-list'
import { BarChartPanel } from '@/components/bar-chart-panel'
import { StatCard } from '@/components/stat-card'
import { db } from '@/lib/db'
import { classes, students, teachers } from '@/lib/db/schema'
import { listAnnouncementsFor } from '@/lib/queries'
import { attendanceRateByClass, averageScoreBySubject, recentActivity } from '@/lib/reports'
import type { CurrentUser } from '@/lib/session'
import { panelClass } from '@/lib/ui'

export async function AdminOverview({ user }: { user: CurrentUser }) {
  const [[studentCount], [teacherCount], [classCount], attendanceByClass, subjectAverages, activity, announcements] =
    await Promise.all([
      db.select({ value: count() }).from(students),
      db.select({ value: count() }).from(teachers),
      db.select({ value: count() }).from(classes),
      attendanceRateByClass(),
      averageScoreBySubject(),
      recentActivity(6),
      listAnnouncementsFor('admin', 3),
    ])

  const averageAttendance =
    attendanceByClass.length > 0
      ? `${Math.round(attendanceByClass.reduce((sum, row) => sum + row.rate, 0) / attendanceByClass.length)}%`
      : 'No data'

  return (
    <div className="grid gap-6">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Students" value={studentCount.value} />
        <StatCard label="Teachers" value={teacherCount.value} />
        <StatCard label="Classes" value={classCount.value} />
        <StatCard label="Average attendance" value={averageAttendance} hint="Present or late, all classes" />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className={`${panelClass} grid gap-4 p-5`}>
          <h2 className="font-medium">Attendance by class</h2>
          {attendanceByClass.length > 0 ? (
            <BarChartPanel
              data={attendanceByClass.map((row) => ({ label: row.label, value: row.rate }))}
              seriesLabel="Attendance"
              description={attendanceByClass.map((row) => `${row.label} ${row.rate}%`).join(', ')}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Attendance will appear here once teachers record it.</p>
          )}
        </div>
        <div className={`${panelClass} grid gap-4 p-5`}>
          <h2 className="font-medium">Average score by subject</h2>
          {subjectAverages.length > 0 ? (
            <BarChartPanel
              data={subjectAverages.map((row) => ({ label: row.subject, value: row.average }))}
              seriesLabel="Average score"
              description={subjectAverages.map((row) => `${row.subject} ${row.average}%`).join(', ')}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Scores appear here after results are published.</p>
          )}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className={`${panelClass} grid gap-4 p-5`}>
          <h2 className="font-medium">Latest announcements</h2>
          <AnnouncementList
            items={announcements}
            currentUserId={user.id}
            isAdmin
            emptyMessage="No announcements yet."
          />
        </div>
        <div className={`${panelClass} grid gap-4 p-5`}>
          <h2 className="font-medium">Recent activity</h2>
          {activity.length > 0 ? (
            <ul className="grid gap-3 text-sm">
              {activity.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 border-t pt-3 first:border-t-0 first:pt-0">
                  <span className="text-pretty">
                    {entry.action.replaceAll('.', ' ')}
                    {entry.details ? <span className="text-muted-foreground"> · {entry.details}</span> : null}
                  </span>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={entry.createdAt.toISOString()}>
                    {entry.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Actions taken in the system will be listed here.</p>
          )}
        </div>
      </section>
    </div>
  )
}
