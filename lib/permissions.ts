import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { classSubjects, exams, teachers } from '@/lib/db/schema'
import type { CurrentUser } from '@/lib/session'

// Teachers may only manage the class subjects they are assigned to; administrators manage all.
export async function canManageClassSubject(actor: CurrentUser, classSubjectId: number): Promise<boolean> {
  if (actor.role === 'admin') return true
  if (actor.role !== 'teacher') return false

  const [assignment] = await db
    .select({ id: classSubjects.id })
    .from(classSubjects)
    .innerJoin(teachers, eq(classSubjects.teacherId, teachers.id))
    .where(and(eq(classSubjects.id, classSubjectId), eq(teachers.userId, actor.id)))
    .limit(1)

  return Boolean(assignment)
}

export async function canManageExam(actor: CurrentUser, examId: number): Promise<boolean> {
  const [exam] = await db
    .select({ classSubjectId: exams.classSubjectId })
    .from(exams)
    .where(eq(exams.id, examId))
    .limit(1)

  if (!exam) return false
  return canManageClassSubject(actor, exam.classSubjectId)
}
