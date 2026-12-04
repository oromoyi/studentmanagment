import { createParentComment, deleteParentComment } from '@/actions/teaching'
import { ActionForm } from '@/components/action-form'
import { Button } from '@/components/ui/button'
import { STUDENT_CONDITION_LABELS, type StudentCondition } from '@/lib/constants'
import { inputClass, panelClass } from '@/lib/ui'

export type ParentStudentNoteItem = {
  id: number
  studentName: string
  subjectName: string | null
  className: string | null
  section: string | null
  teacherName: string | null
  authorName: string | null
  condition: string
  note: string
  createdAt: Date
}

export type ParentCommentReplyItem = {
  id: number
  studentNoteId: number | null
  parentId: number
  parentName: string
  authorUserId: string | null
  authorName: string | null
  comment: string
  createdAt: Date
}

export function ParentNotesList({
  notes,
  comments = [],
  currentParentId,
  canReply = false,
  emptyMessage = 'No teacher observations for your children yet.',
}: {
  notes: ParentStudentNoteItem[]
  comments?: ParentCommentReplyItem[]
  currentParentId?: number
  canReply?: boolean
  emptyMessage?: string
}) {
  if (notes.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>
  }

  return (
    <ul className="grid gap-3">
      {notes.map((item) => {
        const conditionLabel =
          STUDENT_CONDITION_LABELS[item.condition as StudentCondition] ?? item.condition
        const writer = item.teacherName ?? item.authorName ?? 'Teacher'
        const contextLabel = item.subjectName
          ? `${item.subjectName}${item.className ? ` (${item.className} ${item.section ?? ''})` : ''}`
          : 'General observation'
        const replies = comments
          .filter((reply) => reply.studentNoteId === item.id)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

        return (
          <li key={item.id} className={`${panelClass} grid gap-3 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <span className="font-medium">{item.studentName}</span>
                <span className="text-muted-foreground">{` · ${contextLabel}`}</span>
              </div>
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                {conditionLabel}
              </span>
            </div>
            <p className="text-sm text-pretty whitespace-pre-line">{item.note}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>By {writer}</span>
              <time dateTime={item.createdAt.toISOString()}>
                {item.createdAt.toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </time>
            </div>

            {replies.length > 0 ? (
              <ul className="grid gap-2 border-t pt-3">
                {replies.map((reply) => {
                  const sender = reply.authorName ?? reply.parentName
                  const canDelete = currentParentId !== undefined && currentParentId === reply.parentId
                  return (
                    <li
                      key={reply.id}
                      className="flex items-start justify-between gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs"
                    >
                      <div className="grid gap-0.5">
                        <span className="font-medium text-foreground">{sender}</span>
                        <p className="text-sm text-foreground whitespace-pre-line">{reply.comment}</p>
                      </div>
                      {canDelete ? (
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

            {canReply ? (
              <div className="border-t pt-3">
                <ActionForm
                  action={createParentComment}
                  submitLabel="Send reply"
                  className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <input type="hidden" name="studentNoteId" value={item.id} />
                  <input
                    name="comment"
                    required
                    minLength={2}
                    placeholder="Write a comment for the teacher..."
                    aria-label={`Reply about ${item.studentName}`}
                    className={inputClass}
                  />
                </ActionForm>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
