import { db } from '@/lib/db'
import { activityLogs } from '@/lib/db/schema'

type DbInserter = Pick<typeof db, 'insert'>

type ActivityInput = {
  actorUserId: string
  action: string
  entityType: string
  entityId?: string | number
  details?: string
}

export async function logActivity(
  { actorUserId, action, entityType, entityId, details }: ActivityInput,
  executor: DbInserter = db,
) {
  await executor.insert(activityLogs).values({
    actorUserId,
    action,
    entityType,
    entityId: entityId === undefined ? null : String(entityId),
    details: details ?? null,
  })
}
