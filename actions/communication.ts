'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionResult } from '@/lib/action-result'
import { logActivity } from '@/lib/activity'
import { db } from '@/lib/db'
import { announcements } from '@/lib/db/schema'
import { ANNOUNCEMENT_ALLOWED_ROLES } from '@/lib/announcement-roles'
import { ANNOUNCEMENT_AUDIENCES } from '@/lib/constants'
import { databaseErrorResult, parseForm, requiredText } from '@/lib/forms'
import { authorize } from '@/lib/session'

const announcementSchema = z.object({
  title: requiredText('Title', 3),
  body: requiredText('Message', 5),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES, { message: 'Choose who should see this' }),
})

export async function createAnnouncement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(ANNOUNCEMENT_ALLOWED_ROLES)
  if (!actor) return { ok: false, message: 'Only administrators and teachers can post announcements.' }

  const parsed = parseForm(announcementSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    const [created] = await db
      .insert(announcements)
      .values({
        title: parsed.data.title,
        body: parsed.data.body,
        audience: parsed.data.audience,
        authorUserId: actor.id,
      })
      .returning({ id: announcements.id })

    await logActivity({
      actorUserId: actor.id,
      action: 'announcement.created',
      entityType: 'announcement',
      entityId: created.id,
      details: parsed.data.title,
    })
  } catch (error) {
    return databaseErrorResult(error, 'The announcement could not be posted.')
  }

  revalidatePath('/announcements')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Announcement posted.' }
}

export async function deleteAnnouncement(formData: FormData): Promise<void> {
  const actor = await authorize(ANNOUNCEMENT_ALLOWED_ROLES)
  const announcementId = Number(formData.get('announcementId'))
  if (!actor || !Number.isInteger(announcementId) || announcementId <= 0) return

  // Administrators can remove any announcement; teachers only their own.
  const ownership =
    actor.role === 'admin' ? undefined : eq(announcements.authorUserId, actor.id)
  await db
    .delete(announcements)
    .where(ownership ? and(eq(announcements.id, announcementId), ownership) : eq(announcements.id, announcementId))

  revalidatePath('/announcements')
  revalidatePath('/dashboard')
}
