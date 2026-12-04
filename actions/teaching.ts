'use server'

import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionResult } from '@/lib/action-result'
import { logActivity } from '@/lib/activity'
import { db } from '@/lib/db'
import {
  attendance,
  classSubjects,
  examResults,
  exams,
  parentComments,
  parentStudents,
  parents,
  studentNotes,
  students,
  teachers,
} from '@/lib/db/schema'
import { ATTENDANCE_STATUSES, STUDENT_CONDITIONS, type AttendanceStatus } from '@/lib/constants'
import { databaseErrorResult, optionalId, parseForm, positiveWholeNumber, requiredDate, requiredId, requiredText } from '@/lib/forms'
import { canManageClassSubject, canManageExam } from '@/lib/permissions'
import { authorize } from '@/lib/session'

const NOT_ALLOWED: ActionResult = {
  ok: false,
  message: 'You can only change records for class subjects assigned to you.',
}

const attendanceSchema = z.object({
  classSubjectId: requiredId('Class subject'),
  attendanceDate: requiredDate('Date'),
})

const examSchema = z.object({
  classSubjectId: requiredId('Class subject'),
  title: requiredText('Exam title', 2),
  term: requiredText('Term'),
  examDate: requiredDate('Exam date'),
  maxMarks: positiveWholeNumber('Maximum marks', 1000),
})

const marksSchema = z.object({
  examId: requiredId('Exam'),
})

const studentNoteSchema = z.object({
  classSubjectId: optionalId,
  studentId: requiredId('Student'),
  condition: z.enum(STUDENT_CONDITIONS, { message: 'Choose a valid condition' }),
  note: requiredText('Observation', 3),
})

const parentCommentSchema = z.object({
  studentNoteId: optionalId,
  teacherId: optionalId,
  studentId: optionalId,
  comment: requiredText('Comment', 2),
})

const STATUS_PREFIX = 'status-'
const MARKS_PREFIX = 'marks-'
const REMARKS_PREFIX = 'remarks-'

export async function saveAttendance(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin', 'teacher'])
  if (!actor) return NOT_ALLOWED

  const parsed = parseForm(attendanceSchema, formData)
  if (!parsed.ok) return parsed.result
  const { classSubjectId, attendanceDate } = parsed.data

  if (!(await canManageClassSubject(actor, classSubjectId))) return NOT_ALLOWED

  const [classSubject] = await db
    .select({ classId: classSubjects.classId })
    .from(classSubjects)
    .where(eq(classSubjects.id, classSubjectId))
    .limit(1)
  if (!classSubject) return { ok: false, message: 'That class subject no longer exists.' }

  const roster = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.classId, classSubject.classId))
  const rosterIds = new Set(roster.map((student) => student.id))

  const rows: {
    studentId: number
    classSubjectId: number
    attendanceDate: string
    status: AttendanceStatus
    markedByUserId: string
  }[] = []

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith(STATUS_PREFIX)) continue
    const studentId = Number(key.slice(STATUS_PREFIX.length))
    const status = ATTENDANCE_STATUSES.find((candidate) => candidate === value)
    if (!status || !rosterIds.has(studentId)) continue
    rows.push({ studentId, classSubjectId, attendanceDate, status, markedByUserId: actor.id })
  }

  if (rows.length === 0) return { ok: false, message: 'Mark at least one student before saving.' }

  try {
    await db
      .insert(attendance)
      .values(rows)
      .onConflictDoUpdate({
        target: [attendance.studentId, attendance.classSubjectId, attendance.attendanceDate],
        set: {
          status: sql`excluded.status`,
          markedByUserId: sql`excluded.marked_by_user_id`,
        },
      })
  } catch (error) {
    return databaseErrorResult(error, 'Attendance could not be saved for these students.')
  }

  await logActivity({
    actorUserId: actor.id,
    action: 'attendance.saved',
    entityType: 'class_subject',
    entityId: classSubjectId,
    details: `${rows.length} students on ${attendanceDate}`,
  })
  revalidatePath('/attendance')
  revalidatePath('/reports')
  return { ok: true, message: `Saved attendance for ${rows.length} students.` }
}

export async function createExam(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin', 'teacher'])
  if (!actor) return NOT_ALLOWED

  const parsed = parseForm(examSchema, formData)
  if (!parsed.ok) return parsed.result

  if (!(await canManageClassSubject(actor, parsed.data.classSubjectId))) return NOT_ALLOWED

  try {
    const [created] = await db
      .insert(exams)
      .values({
        classSubjectId: parsed.data.classSubjectId,
        title: parsed.data.title,
        term: parsed.data.term,
        examDate: parsed.data.examDate,
        maxMarks: parsed.data.maxMarks,
      })
      .returning({ id: exams.id })

    await logActivity({
      actorUserId: actor.id,
      action: 'exam.created',
      entityType: 'exam',
      entityId: created.id,
      details: parsed.data.title,
    })
  } catch (error) {
    return databaseErrorResult(error, 'This exam could not be created.')
  }

  revalidatePath('/exams')
  return { ok: true, message: 'Exam created. Enter marks from its page.' }
}

export async function saveMarks(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin', 'teacher'])
  if (!actor) return NOT_ALLOWED

  const parsed = parseForm(marksSchema, formData)
  if (!parsed.ok) return parsed.result
  const { examId } = parsed.data

  if (!(await canManageExam(actor, examId))) return NOT_ALLOWED

  const [exam] = await db
    .select({ maxMarks: exams.maxMarks, classId: classSubjects.classId })
    .from(exams)
    .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
    .where(eq(exams.id, examId))
    .limit(1)
  if (!exam) return { ok: false, message: 'That exam no longer exists.' }

  const roster = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.classId, exam.classId))
  const rosterIds = new Set(roster.map((student) => student.id))

  const rows: { examId: number; studentId: number; marks: string; remarks: string | null }[] = []
  const invalidNames: string[] = []

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith(MARKS_PREFIX)) continue
    const raw = String(value).trim()
    if (raw === '') continue
    const studentId = Number(key.slice(MARKS_PREFIX.length))
    if (!rosterIds.has(studentId)) continue

    const marks = Number(raw)
    if (!/^(?:\d+|\d*\.\d{1,2})$/.test(raw) || !Number.isFinite(marks) || marks < 0 || marks > exam.maxMarks) {
      invalidNames.push(raw)
      continue
    }
    const rawRemarks = formData.get(`${REMARKS_PREFIX}${studentId}`)
    const remarks = typeof rawRemarks === 'string' && rawRemarks.trim() ? rawRemarks.trim() : null
    rows.push({ examId, studentId, marks: marks.toString(), remarks })
  }

  if (invalidNames.length > 0) {
    return { ok: false, message: `Marks must be between 0 and ${exam.maxMarks}.` }
  }
  if (rows.length === 0) return { ok: false, message: 'Enter at least one mark before saving.' }

  try {
    await db
      .insert(examResults)
      .values(rows)
      .onConflictDoUpdate({
        target: [examResults.examId, examResults.studentId],
        set: { marks: sql`excluded.marks`, remarks: sql`excluded.remarks` },
      })
  } catch (error) {
    return databaseErrorResult(error, 'Marks could not be saved.')
  }

  await logActivity({
    actorUserId: actor.id,
    action: 'marks.saved',
    entityType: 'exam',
    entityId: examId,
    details: `${rows.length} results`,
  })
  revalidatePath(`/exams/${examId}`)
  revalidatePath('/exams')
  revalidatePath('/results')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
  return { ok: true, message: `Saved marks for ${rows.length} students.` }
}

export async function setExamPublished(formData: FormData): Promise<void> {
  const actor = await authorize(['admin', 'teacher'])
  const examId = Number(formData.get('examId'))
  if (!actor || !Number.isInteger(examId)) return
  if (!(await canManageExam(actor, examId))) return

  const publish = formData.get('publish') === 'true'
  await db.update(exams).set({ isPublished: publish }).where(eq(exams.id, examId))
  await logActivity({
    actorUserId: actor.id,
    action: publish ? 'exam.published' : 'exam.unpublished',
    entityType: 'exam',
    entityId: examId,
  })
  revalidatePath(`/exams/${examId}`)
  revalidatePath('/exams')
  revalidatePath('/results')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
}

export async function deleteExam(formData: FormData): Promise<void> {
  const actor = await authorize(['admin', 'teacher'])
  const examId = Number(formData.get('examId'))
  if (!actor || !Number.isInteger(examId) || examId <= 0) return
  if (!(await canManageExam(actor, examId))) return

  const [deleted] = await db.delete(exams).where(eq(exams.id, examId)).returning({ id: exams.id })
  if (!deleted) return

  await logActivity({ actorUserId: actor.id, action: 'exam.deleted', entityType: 'exam', entityId: examId })
  revalidatePath('/exams')
  revalidatePath('/results')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
}

export async function createStudentNote(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin', 'teacher'])
  if (!actor) return NOT_ALLOWED

  const parsed = parseForm(studentNoteSchema, formData)
  if (!parsed.ok) return parsed.result

  const classSubjectId = parsed.data.classSubjectId
  if (classSubjectId !== null) {
    if (!(await canManageClassSubject(actor, classSubjectId))) return NOT_ALLOWED
    const [classSubject] = await db
      .select({ classId: classSubjects.classId })
      .from(classSubjects)
      .where(eq(classSubjects.id, classSubjectId))
      .limit(1)
    if (!classSubject) return { ok: false, message: 'That class subject no longer exists.' }

    const [student] = await db
      .select({ id: students.id, classId: students.classId })
      .from(students)
      .where(eq(students.id, parsed.data.studentId))
      .limit(1)
    if (!student || student.classId !== classSubject.classId) {
      return { ok: false, message: 'Choose a student enrolled in this class, or select General observation.' }
    }
  } else {
    const [student] = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, parsed.data.studentId))
      .limit(1)
    if (!student) return { ok: false, message: 'Student not found.' }
  }

  const [teacher] =
    actor.role === 'teacher'
      ? await db.select({ id: teachers.id }).from(teachers).where(eq(teachers.userId, actor.id)).limit(1)
      : []

  try {
    const [created] = await db
      .insert(studentNotes)
      .values({
        studentId: parsed.data.studentId,
        classSubjectId,
        teacherId: teacher?.id ?? null,
        authorUserId: actor.id,
        condition: parsed.data.condition,
        note: parsed.data.note,
      })
      .returning({ id: studentNotes.id })

    await logActivity({
      actorUserId: actor.id,
      action: 'student_note.created',
      entityType: 'student_note',
      entityId: created.id,
      details: parsed.data.condition,
    })
  } catch (error) {
    return databaseErrorResult(error, 'Observation could not be saved.')
  }

  revalidatePath('/notes')
  revalidatePath('/results')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Observation saved for parents.' }
}

export async function deleteStudentNote(formData: FormData): Promise<void> {
  const actor = await authorize(['admin', 'teacher'])
  const noteId = Number(formData.get('noteId'))
  if (!actor || !Number.isInteger(noteId) || noteId <= 0) return

  const ownership = actor.role === 'admin' ? undefined : eq(studentNotes.authorUserId, actor.id)
  const [deleted] = await db
    .delete(studentNotes)
    .where(ownership ? and(eq(studentNotes.id, noteId), ownership) : eq(studentNotes.id, noteId))
    .returning({ id: studentNotes.id })
  if (!deleted) return

  await logActivity({
    actorUserId: actor.id,
    action: 'student_note.deleted',
    entityType: 'student_note',
    entityId: noteId,
  })
  revalidatePath('/notes')
  revalidatePath('/results')
  revalidatePath('/dashboard')
}

export async function createParentComment(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['parent', 'teacher', 'admin'])
  if (!actor) return { ok: false, message: 'Only parents, teachers, and administrators can comment here.' }

  const parsed = parseForm(parentCommentSchema, formData)
  if (!parsed.ok) return parsed.result

  const studentNoteId = parsed.data.studentNoteId
  let parentId: number
  let studentId: number | null = parsed.data.studentId
  let classSubjectId: number | null = null
  let teacherId: number | null = parsed.data.teacherId

  if (actor.role === 'parent') {
    const [parent] = await db
      .select({ id: parents.id })
      .from(parents)
      .where(eq(parents.userId, actor.id))
      .limit(1)
    if (!parent) return { ok: false, message: 'Your account is not linked to a parent profile yet.' }
    parentId = parent.id

    if (studentNoteId) {
      const [targetNote] = await db
        .select({
          studentId: studentNotes.studentId,
          classSubjectId: studentNotes.classSubjectId,
          teacherId: studentNotes.teacherId,
        })
        .from(studentNotes)
        .where(eq(studentNotes.id, studentNoteId))
        .limit(1)
      if (!targetNote) return { ok: false, message: 'That observation no longer exists.' }

      const [childLink] = await db
        .select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.parentId, parent.id), eq(parentStudents.studentId, targetNote.studentId)))
        .limit(1)
      if (!childLink) return { ok: false, message: 'You can only comment on observations for your children.' }

      studentId = targetNote.studentId
      classSubjectId = targetNote.classSubjectId
      teacherId = targetNote.teacherId
    } else if (studentId !== null) {
      const [childLink] = await db
        .select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.parentId, parent.id), eq(parentStudents.studentId, studentId)))
        .limit(1)
      if (!childLink) return { ok: false, message: 'You can only select your own children.' }
    }
  } else {
    if (!studentNoteId) {
      return { ok: false, message: 'Select an observation to reply to.' }
    }
    const [targetNote] = await db
      .select({
        studentId: studentNotes.studentId,
        classSubjectId: studentNotes.classSubjectId,
        teacherId: studentNotes.teacherId,
      })
      .from(studentNotes)
      .where(eq(studentNotes.id, studentNoteId))
      .limit(1)
    if (!targetNote) return { ok: false, message: 'That observation no longer exists.' }

    if (targetNote.classSubjectId !== null && !(await canManageClassSubject(actor, targetNote.classSubjectId))) {
      return NOT_ALLOWED
    }

    const [childParent] = await db
      .select({ parentId: parentStudents.parentId })
      .from(parentStudents)
      .where(eq(parentStudents.studentId, targetNote.studentId))
      .limit(1)
    if (!childParent) {
      return { ok: false, message: 'No parent is linked to this student yet.' }
    }

    const [teacher] =
      actor.role === 'teacher'
        ? await db.select({ id: teachers.id }).from(teachers).where(eq(teachers.userId, actor.id)).limit(1)
        : []

    parentId = childParent.parentId
    studentId = targetNote.studentId
    classSubjectId = targetNote.classSubjectId
    teacherId = teacher?.id ?? targetNote.teacherId
  }

  try {
    const [created] = await db
      .insert(parentComments)
      .values({
        studentNoteId: studentNoteId ?? null,
        parentId,
        studentId,
        classSubjectId,
        teacherId,
        authorUserId: actor.id,
        comment: parsed.data.comment,
      })
      .returning({ id: parentComments.id })

    await logActivity({
      actorUserId: actor.id,
      action: 'parent_comment.created',
      entityType: 'parent_comment',
      entityId: created.id,
    })
  } catch (error) {
    return databaseErrorResult(error, 'Comment could not be sent.')
  }

  revalidatePath('/notes')
  revalidatePath('/results')
  revalidatePath('/dashboard')
  return { ok: true, message: actor.role === 'parent' ? 'Comment sent to teacher.' : 'Reply posted.' }
}

export async function deleteParentComment(formData: FormData): Promise<void> {
  const actor = await authorize(['parent', 'teacher', 'admin'])
  const commentId = Number(formData.get('commentId'))
  if (!actor || !Number.isInteger(commentId) || commentId <= 0) return

  let whereClause = eq(parentComments.id, commentId)
  if (actor.role === 'parent') {
    const [parent] = await db
      .select({ id: parents.id })
      .from(parents)
      .where(eq(parents.userId, actor.id))
      .limit(1)
    if (!parent) return
    whereClause = and(eq(parentComments.id, commentId), eq(parentComments.parentId, parent.id))!
  } else if (actor.role === 'teacher') {
    whereClause = and(eq(parentComments.id, commentId), eq(parentComments.authorUserId, actor.id))!
  }

  const [deleted] = await db.delete(parentComments).where(whereClause).returning({ id: parentComments.id })
  if (!deleted) return

  await logActivity({
    actorUserId: actor.id,
    action: 'parent_comment.deleted',
    entityType: 'parent_comment',
    entityId: commentId,
  })
  revalidatePath('/notes')
  revalidatePath('/results')
  revalidatePath('/dashboard')
}
