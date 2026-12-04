import Link from 'next/link'
import { AnnouncementList } from '@/components/announcement-list'
import { ParentNotesList } from '@/components/parent-notes-list'
import { ResultsTable } from '@/components/results-table'
import { StatCard } from '@/components/stat-card'
import { UnlinkedNotice } from '@/components/unlinked-notice'
import { attendanceRate } from '@/lib/grading'
import {
  attendanceTotalsForStudents,
  getParentProfile,
  listAnnouncementsFor,
  listChildren,
  listParentCommentsForParent,
  parentStudentNotesForChildren,
  publishedResultsForStudents,
} from '@/lib/queries'
import type { CurrentUser } from '@/lib/session'
import { panelClass } from '@/lib/ui'

export async function ParentOverview({ user, view }: { user: CurrentUser; view?: string }) {
  const profile = await getParentProfile(user.id)
  if (!profile) return <UnlinkedNotice />
  const activeView = view === 'results' || view === 'observations' ? view : 'summary'

  const children = await listChildren(profile.id)
  const childIds = children.map((child) => child.id)
  const [totals, results, notes, comments, announcements] = await Promise.all([
    attendanceTotalsForStudents(childIds),
    publishedResultsForStudents(childIds),
    parentStudentNotesForChildren(childIds),
    listParentCommentsForParent(profile.id),
    listAnnouncementsFor('parent', 3),
  ])

  return (
    <div className="grid gap-6">
      {activeView === 'summary' ? (
        <>
          <section aria-label="Children" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {children.length === 0 ? (
              <p className="text-sm text-muted-foreground sm:col-span-2">
                No children are linked to your profile yet. Ask the school office to link them.
              </p>
            ) : (
              children.map((child) => {
                const childTotals = totals.get(child.id) ?? { present: 0, late: 0, total: 0 }
                return (
                  <StatCard
                    key={child.id}
                    label={`${child.fullName} · ${child.className ?? 'No class'}${child.section ? ` ${child.section}` : ''}`}
                    value={childTotals.total > 0 ? `${attendanceRate(childTotals)}%` : 'No records'}
                    hint={`Attendance (present or late) · ${child.studentCode}`}
                  />
                )
              })
            )}
          </section>

          <section className={`${panelClass} grid content-start gap-4 p-5`}>
            <h2 className="font-medium">Announcements</h2>
            <AnnouncementList items={announcements} currentUserId={user.id} isAdmin={false} emptyMessage="Nothing new right now." />
          </section>
        </>
      ) : null}

      {activeView === 'results' ? (
        <section className={`${panelClass} grid gap-4 p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">Recent results</h2>
            <Link href="/results" className="text-xs text-primary underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
          <ResultsTable rows={results.slice(0, 8)} showStudent />
        </section>
      ) : null}

      {activeView === 'observations' ? (
        <section className={`${panelClass} grid gap-4 p-5`} aria-labelledby="parent-notes-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="parent-notes-heading" className="font-medium">
              Teacher observations (Parents only)
            </h2>
            <Link href="/notes" className="text-xs text-primary underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
          <ParentNotesList notes={notes.slice(0, 6)} comments={comments} currentParentId={profile.id} />
        </section>
      ) : null}
    </div>
  )
}
