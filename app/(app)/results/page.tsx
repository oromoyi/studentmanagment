import { PageHeader } from '@/components/page-header'
import {
  ParentNotesList,
  type ParentCommentReplyItem,
  type ParentStudentNoteItem,
} from '@/components/parent-notes-list'
import { ResultsTable } from '@/components/results-table'
import { UnlinkedNotice } from '@/components/unlinked-notice'
import {
  getParentProfile,
  getStudentProfile,
  listChildren,
  listParentCommentsForParent,
  parentStudentNotesForChildren,
  publishedResultsForStudents,
} from '@/lib/queries'
import { requireRole } from '@/lib/session'

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await requireRole(['student', 'parent'])
  const { view } = await searchParams
  const showNotesOnly = user.role === 'parent' && view === 'notes'

  let studentIds: number[] = []
  let showStudentNames = false
  let parentId: number | undefined

  if (user.role === 'student') {
    const profile = await getStudentProfile(user.id)
    if (!profile) return <UnlinkedNotice />
    studentIds = [profile.id]
  } else {
    const profile = await getParentProfile(user.id)
    if (!profile) return <UnlinkedNotice />
    parentId = profile.id
    studentIds = (await listChildren(profile.id)).map((child) => child.id)
    showStudentNames = true
  }

  const [results, parentNotes, parentComments] = await Promise.all([
    showNotesOnly ? Promise.resolve([]) : publishedResultsForStudents(studentIds),
    showNotesOnly
      ? parentStudentNotesForChildren(studentIds)
      : Promise.resolve([] as ParentStudentNoteItem[]),
    showNotesOnly && parentId !== undefined
      ? listParentCommentsForParent(parentId)
      : Promise.resolve([] as ParentCommentReplyItem[]),
  ])

  return (
    <div className="grid gap-8">
      <PageHeader
        title={showNotesOnly ? 'Teacher observations (Parents only)' : showStudentNames ? 'Children results' : 'Results'}
        description={
          showNotesOnly
            ? 'Private observations from teachers about your children. Students cannot see this view.'
            : showStudentNames
              ? 'Published exam results for your children.'
              : 'Your published exam results, with grades by percentage.'
        }
      />

      {showNotesOnly ? (
        <section className="grid gap-4" aria-labelledby="children-notes-heading">
          <h2 id="children-notes-heading" className="sr-only">
            Teacher observations (Parents only)
          </h2>
          <ParentNotesList
            notes={parentNotes}
            comments={parentComments}
            currentParentId={parentId}
            canReply
          />
        </section>
      ) : (
        <ResultsTable rows={results} showStudent={showStudentNames} />
      )}
    </div>
  )
}
