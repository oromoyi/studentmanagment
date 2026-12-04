import { deleteAnnouncement } from '@/actions/communication'
import { Button } from '@/components/ui/button'
import { AUDIENCE_LABELS, type AnnouncementAudience } from '@/lib/constants'
import { panelClass } from '@/lib/ui'

export type AnnouncementItem = {
  id: number
  title: string
  body: string
  audience: string
  authorUserId: string | null
  createdAt: Date
}

export function AnnouncementList({
  items,
  currentUserId,
  isAdmin,
  emptyMessage,
}: {
  items: AnnouncementItem[]
  currentUserId: string
  isAdmin: boolean
  emptyMessage: string
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>
  }

  return (
    <ul className="grid gap-3">
      {items.map((item) => {
        const canDelete = isAdmin || item.authorUserId === currentUserId
        const audienceLabel = AUDIENCE_LABELS[item.audience as AnnouncementAudience] ?? item.audience
        return (
          <li key={item.id} className={`${panelClass} grid gap-2 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium">{item.title}</h3>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                For: {audienceLabel}
              </span>
            </div>
            <p className="text-sm text-pretty whitespace-pre-line">{item.body}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <time className="text-xs text-muted-foreground" dateTime={item.createdAt.toISOString()}>
                {item.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </time>
              {canDelete ? (
                <form action={deleteAnnouncement}>
                  <input type="hidden" name="announcementId" value={item.id} />
                  <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                    Delete
                  </Button>
                </form>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
