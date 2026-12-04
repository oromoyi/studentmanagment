import Link from 'next/link'
import { AnnouncementList } from '@/components/announcement-list'
import { StatCard } from '@/components/stat-card'
import { UnlinkedNotice } from '@/components/unlinked-notice'
import { buttonStyles } from '@/components/button-styles'
import { getTeacherProfile, listAnnouncementsFor, listManageableClassSubjects } from '@/lib/queries'
import type { CurrentUser } from '@/lib/session'
import { panelClass } from '@/lib/ui'

export async function TeacherOverview({ user }: { user: CurrentUser }) {
  const [profile, assignments, announcements] = await Promise.all([
    getTeacherProfile(user.id),
    listManageableClassSubjects(user),
    listAnnouncementsFor('teacher', 3),
  ])

  if (!profile) {
    return <UnlinkedNotice />
  }

  return (
    <div className="grid gap-6">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-4">
        <StatCard label="Assigned classes" value={assignments.length} hint="Class subjects you teach" />
        <StatCard label="Announcements" value={announcements.length} hint="Recent updates for teachers" />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className={`${panelClass} grid gap-4 p-5`}>
          <h2 className="font-medium">Your classes</h2>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No class subjects are assigned to you yet.</p>
          ) : (
            <ul className="grid gap-3">
              {assignments.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
                >
                  <div className="grid gap-0.5">
                    <p className="font-medium">{assignment.subjectName}</p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.className} {assignment.section}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/attendance?classSubjectId=${assignment.id}`}
                      className={buttonStyles('outline', 'sm')}
                    >
                      Attendance
                    </Link>
                    <Link href={`/exams?classSubjectId=${assignment.id}`} className={buttonStyles('outline', 'sm')}>
                      Exams
                    </Link>
                    <Link href={`/notes?classSubjectId=${assignment.id}`} className={buttonStyles('outline', 'sm')}>
                      Notes
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${panelClass} grid content-start gap-4 p-5`}>
          <h2 className="font-medium">Announcements</h2>
          <AnnouncementList
            items={announcements}
            currentUserId={user.id}
            isAdmin={false}
            emptyMessage="No announcements yet."
          />
        </div>
      </section>
    </div>
  )
}
