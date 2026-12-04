import {
  createParentComment,
  createStudentNote,
  deleteParentComment,
  deleteStudentNote,
} from '@/actions/teaching'
import { ActionForm } from '@/components/action-form'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { ParentNotesList } from '@/components/parent-notes-list'
import { UnlinkedNotice } from '@/components/unlinked-notice'
import { Button } from '@/components/ui/button'
import {
  STUDENT_CONDITION_LABELS,
  STUDENT_CONDITIONS,
  type StudentCondition,
} from '@/lib/constants'
import {
  getParentProfile,
  listAllStudentsForNotes,
  listAllTeachersForNotes,
  listChildren,
  listClassStudents,
  listManageableClassSubjects,
  listParentCommentsForActor,
  listParentCommentsForParent,
  listStudentNotesForActor,
  parentStudentNotesForChildren,
} from '@/lib/queries'
import { requireRole } from '@/lib/session'
import { inputClass, panelClass, textareaClass } from '@/lib/ui'

export default async function StudentNotesPage({
  searchParams,
}: {
  searchParams: Promise<{ classSubjectId?: string; view?: string }>
}) {
  const actor = await requireRole(['admin', 'teacher', 'parent'])
  const params = await searchParams
  const activeView =
    params.view === 'comments' || params.view === 'write' ? params.view : 'observations'

  if (actor.role === 'parent') {
    const profile = await getParentProfile(actor.id)
    if (!profile) return <UnlinkedNotice />
    const children = await listChildren(profile.id)
    const childIds = children.map((child) => child.id)

    const [parentNotes, comments, allTeachers] = await Promise.all([
      activeView === 'observations' ? parentStudentNotesForChildren(childIds) : Promise.resolve([]),
      activeView === 'observations' || activeView === 'comments'
        ? listParentCommentsForParent(profile.id)
        : Promise.resolve([]),
      activeView === 'write' ? listAllTeachersForNotes() : Promise.resolve([]),
    ])
    const directComments = comments.filter((comment) => comment.studentNoteId === null)

    const parentTitles = {
      observations: 'Teacher observations & replies',
      comments: 'Your comments to teachers',
      write: 'Comment for a teacher',
    } as const

    return (
      <div className="grid gap-8">
        <PageHeader
          title={parentTitles[activeView]}
          description="Private communication with teachers. Students cannot see this page."
        />

        {activeView === 'observations' ? (
          <section aria-labelledby="parent-observations-heading" className="grid gap-4">
            <h2 id="parent-observations-heading" className="font-medium">
              Teacher observations ({parentNotes.length})
            </h2>
            <ParentNotesList
              notes={parentNotes}
              comments={comments}
              currentParentId={profile.id}
              canReply
            />
          </section>
        ) : null}

        {activeView === 'comments' ? (
          <section aria-labelledby="direct-comments-heading" className="grid gap-4">
            <h2 id="direct-comments-heading" className="font-medium">
              Your comments to teachers ({directComments.length})
            </h2>
            {directComments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No direct comments sent yet.</p>
            ) : (
              <ul className="grid gap-3">
                {directComments.map((item) => (
                  <li key={item.id} className={`${panelClass} grid gap-2 p-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>
                        <span className="font-medium">To: {item.teacherName ?? 'All teachers'}</span>
                        {item.studentName ? (
                          <span className="text-muted-foreground">{` · Student: ${item.studentName}`}</span>
                        ) : null}
                        {item.subjectName ? (
                          <span className="text-muted-foreground">
                            {` · ${item.subjectName} (${item.className ?? ''} ${item.section ?? ''})`}
                          </span>
                        ) : null}
                      </span>
                      <time className="text-xs text-muted-foreground" dateTime={item.createdAt.toISOString()}>
                        {item.createdAt.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </time>
                    </div>
                    <p className="text-sm text-pretty whitespace-pre-line">{item.comment}</p>
                    <div className="flex justify-end">
                      <form action={deleteParentComment}>
                        <input type="hidden" name="commentId" value={item.id} />
                        <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                          Delete
                        </Button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {activeView === 'write' ? (
          <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="comment-teacher-heading">
            <h2 id="comment-teacher-heading" className="font-medium">
              New comment for teacher
            </h2>
            <ActionForm action={createParentComment} submitLabel="Send comment">
              <Field label="Teacher">
                <select name="teacherId" defaultValue="" className={inputClass}>
                  <option value="">Any / General teacher</option>
                  {allTeachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.fullName}
                      {teacher.specialization ? ` (${teacher.specialization})` : ''}
                    </option>
                  ))}
                </select>
              </Field>
              {children.length > 0 ? (
                <Field label="Student (optional)">
                  <select name="studentId" defaultValue="" className={inputClass}>
                    <option value="">General / All children</option>
                    {children.map((child) => (
                      <option key={child.id} value={child.id}>
                        {child.fullName} ({child.studentCode})
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              <Field label="Comment" hint="Visible only to teachers and school administrators.">
                <textarea name="comment" required minLength={2} rows={4} className={textareaClass} />
              </Field>
            </ActionForm>
          </section>
        ) : null}
      </div>
    )
  }

  const assignments = await listManageableClassSubjects(actor)
  const selected = assignments.find((row) => String(row.id) === params.classSubjectId)
  const assignmentIds = assignments.map((row) => row.id)

  const [roster, allStudents, notes, parentComments] = await Promise.all([
    activeView === 'write' && selected ? listClassStudents(selected.classId) : Promise.resolve([]),
    activeView === 'write' && !selected ? listAllStudentsForNotes() : Promise.resolve([]),
    activeView === 'observations' ? listStudentNotesForActor(actor, assignmentIds) : Promise.resolve([]),
    activeView === 'observations' || activeView === 'comments'
      ? listParentCommentsForActor(actor, assignmentIds)
      : Promise.resolve([]),
  ])
  const studentOptions = selected ? roster : allStudents
  const directParentComments = parentComments.filter((comment) => comment.studentNoteId === null)

  const staffTitles = {
    observations: 'Student observations & replies',
    comments: 'Comments from parents',
    write: 'Write observation for parent',
  } as const

  return (
    <div className="grid gap-8">
      <PageHeader
        title={staffTitles[activeView]}
        description="Record laziness, cleverness, effort, or behavior conditions, and read or reply to parent comments. Students cannot see this page."
      />

      {activeView === 'observations' ? (
        <section aria-labelledby="notes-list-heading" className="grid content-start gap-4">
          <h2 id="notes-list-heading" className="font-medium">
            {notes.length} {notes.length === 1 ? 'observation' : 'observations'}
          </h2>
          {notes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No observations written yet.</p>
          ) : (
            <ul className="grid gap-3">
              {notes.map((item) => {
                const conditionLabel =
                  STUDENT_CONDITION_LABELS[item.condition as StudentCondition] ?? item.condition
                const canDelete = actor.role === 'admin' || item.authorUserId === actor.id
                const replies = parentComments
                  .filter((reply) => reply.studentNoteId === item.id)
                  .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

                return (
                  <li key={item.id} className={`${panelClass} grid gap-3 p-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm">
                        <span className="font-medium">{item.studentName}</span>{' '}
                        <span className="font-mono text-xs text-muted-foreground">({item.studentCode})</span>
                        <span className="block text-xs text-muted-foreground">
                          {item.subjectName
                            ? `${item.className ?? ''} ${item.section ?? ''} · ${item.subjectName}`
                            : 'General observation'}
                        </span>
                      </div>
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                        {conditionLabel}
                      </span>
                    </div>
                    <p className="text-sm text-pretty whitespace-pre-line">{item.note}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        By {item.teacherName ?? item.authorName ?? 'Staff'} ·{' '}
                        <time dateTime={item.createdAt.toISOString()}>
                          {item.createdAt.toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </time>
                      </span>
                      {canDelete ? (
                        <form action={deleteStudentNote}>
                          <input type="hidden" name="noteId" value={item.id} />
                          <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                            Delete
                          </Button>
                        </form>
                      ) : null}
                    </div>

                    {replies.length > 0 ? (
                      <ul className="grid gap-2 border-t pt-3">
                        {replies.map((reply) => {
                          const canDeleteReply = actor.role === 'admin' || reply.authorUserId === actor.id
                          return (
                            <li
                              key={reply.id}
                              className="flex items-start justify-between gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs"
                            >
                              <div className="grid gap-0.5">
                                <span className="font-medium text-foreground">
                                  {reply.authorName ?? reply.parentName}
                                </span>
                                <p className="text-sm text-foreground whitespace-pre-line">{reply.comment}</p>
                              </div>
                              {canDeleteReply ? (
                                <form action={deleteParentComment}>
                                  <input type="hidden" name="commentId" value={reply.id} />
                                  <Button type="submit" variant="ghost" size="xs" className="text-destructive">
                                    Delete
                                  </Button>
                                </form>
                              ) : null}
                            </li>
                          )
                        })}
                      </ul>
                    ) : null}

                    <div className="border-t pt-3">
                      <ActionForm
                        action={createParentComment}
                        submitLabel="Reply"
                        className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center"
                      >
                        <input type="hidden" name="studentNoteId" value={item.id} />
                        <input
                          name="comment"
                          required
                          minLength={2}
                          placeholder="Reply to parent..."
                          aria-label={`Reply on observation for ${item.studentName}`}
                          className={inputClass}
                        />
                      </ActionForm>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}

      {activeView === 'comments' ? (
        <section aria-labelledby="parent-direct-comments-heading" className="grid gap-4">
          <h2 id="parent-direct-comments-heading" className="font-medium">
            Comments from parents ({directParentComments.length})
          </h2>
          {directParentComments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments from parents yet.</p>
          ) : (
            <ul className="grid gap-3">
              {directParentComments.map((item) => (
                <li key={item.id} className={`${panelClass} grid gap-2 p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      <span className="font-medium">{item.parentName}</span>
                      {item.teacherName ? (
                        <span className="text-muted-foreground">{` · To: ${item.teacherName}`}</span>
                      ) : null}
                      {item.studentName ? (
                        <span className="text-muted-foreground">
                          {` · regarding ${item.studentName}${item.studentCode ? ` (${item.studentCode})` : ''}`}
                        </span>
                      ) : null}
                      {item.subjectName ? (
                        <span className="text-muted-foreground">
                          {` · ${item.className ?? ''} ${item.section ?? ''} · ${item.subjectName}`}
                        </span>
                      ) : null}
                    </span>
                    <time className="text-xs text-muted-foreground" dateTime={item.createdAt.toISOString()}>
                      {item.createdAt.toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </time>
                  </div>
                  <p className="text-sm text-pretty whitespace-pre-line">{item.comment}</p>
                  {actor.role === 'admin' ? (
                    <div className="flex justify-end">
                      <form action={deleteParentComment}>
                        <input type="hidden" name="commentId" value={item.id} />
                        <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                          Delete
                        </Button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {activeView === 'write' ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="add-note-heading">
          <h2 id="add-note-heading" className="font-medium">
            Observation details
          </h2>
          <div className="grid gap-4">
            {assignments.length > 0 ? (
              <form
                key={selected?.id ?? 'all'}
                action="/notes"
                method="get"
                className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end"
              >
                <input type="hidden" name="view" value="write" />
                <Field label="Class and subject (optional)">
                  <select name="classSubjectId" defaultValue={selected?.id ?? ''} className={inputClass}>
                    <option value="">General (all students)</option>
                    {assignments.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.className} {row.section} · {row.subjectName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Button type="submit" variant="outline">
                  Filter
                </Button>
              </form>
            ) : null}

            {studentOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {selected
                  ? `No students are assigned to ${selected.className} ${selected.section} yet.`
                  : 'No students have been added yet.'}
              </p>
            ) : (
              <ActionForm key={selected?.id ?? 'all'} action={createStudentNote} submitLabel="Send to parent">
                <input type="hidden" name="classSubjectId" value={selected?.id ?? ''} />
                <Field label="Student">
                  <select name="studentId" required defaultValue="" className={inputClass}>
                    <option value="" disabled>
                      Choose a student
                    </option>
                    {studentOptions.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.fullName} ({student.studentCode})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Condition">
                  <select name="condition" required defaultValue="clever" className={inputClass}>
                    {STUDENT_CONDITIONS.map((condition) => (
                      <option key={condition} value={condition}>
                        {STUDENT_CONDITION_LABELS[condition]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Observation for parent"
                  hint="Visible only to the student's parents/guardians, teachers, and administrators."
                >
                  <textarea name="note" required minLength={3} rows={4} className={textareaClass} />
                </Field>
              </ActionForm>
            )}
          </div>
        </section>
      ) : null}
    </div>
  )
}
