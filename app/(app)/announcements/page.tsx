import { createAnnouncement } from '@/actions/communication'
import { ActionForm } from '@/components/action-form'
import { AnnouncementList } from '@/components/announcement-list'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { ANNOUNCEMENT_ALLOWED_ROLES } from '@/lib/announcement-roles'
import { ANNOUNCEMENT_AUDIENCES, AUDIENCE_LABELS } from '@/lib/constants'
import { listAnnouncementsFor } from '@/lib/queries'
import { requireUser } from '@/lib/session'
import { inputClass, panelClass, textareaClass } from '@/lib/ui'

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  const user = await requireUser()
  const { view } = await searchParams
  const canPost = (ANNOUNCEMENT_ALLOWED_ROLES as readonly string[]).includes(user.role)
  const isPost = canPost && view === 'post'
  const items = isPost ? [] : await listAnnouncementsFor(user.role, 50)

  return (
    <div className="grid gap-8">
      <PageHeader
        title={isPost ? 'Post an announcement' : 'Announcements'}
        description={
          isPost
            ? 'Publish a notice to everyone, teachers, students, or parents.'
            : 'School-wide news, and notices for each group.'
        }
      />

      {isPost ? (
        <section className={`${panelClass} grid w-full max-w-lg content-start gap-4 p-5`} aria-labelledby="post-heading">
          <h2 id="post-heading" className="font-medium">
            Announcement details
          </h2>
          <ActionForm action={createAnnouncement} submitLabel="Post">
            <Field label="Title">
              <input name="title" required minLength={3} className={inputClass} />
            </Field>
            <Field label="Message">
              <textarea name="body" required minLength={5} rows={5} className={textareaClass} />
            </Field>
            <Field label="Audience">
              <select name="audience" required defaultValue="all" className={inputClass}>
                {ANNOUNCEMENT_AUDIENCES.map((audience) => (
                  <option key={audience} value={audience}>
                    {AUDIENCE_LABELS[audience]}
                  </option>
                ))}
              </select>
            </Field>
          </ActionForm>
        </section>
      ) : (
        <AnnouncementList
          items={items}
          currentUserId={user.id}
          isAdmin={user.role === 'admin'}
          emptyMessage="No announcements yet."
        />
      )}
    </div>
  )
}
