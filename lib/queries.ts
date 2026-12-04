import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  announcements,
  attendance,
  classSubjects,
  classes,
  examResults,
  exams,
  parentStudents,
  parents,
  parentComments,
  studentNotes,
  students,
  subjects,
  teachers,
  user,
} from '@/lib/db/schema'
import {
  ANNOUNCEMENT_AUDIENCES,
  type AnnouncementAudience,
  type Role,
} from '@/lib/constants'
import type { CurrentUser } from '@/lib/session'

const AUDIENCE_FOR_ROLE: Record<Exclude<Role, 'admin'>, AnnouncementAudience> = {
  teacher: 'teachers',
  student: 'students',
  parent: 'parents',
}

export type AttendanceTotals = { present: number; late: number; total: number }

export async function getTeacherProfile(userId: string) {
  const [profile] = await db.select().from(teachers).where(eq(teachers.userId, userId)).limit(1)
  return profile ?? null
}

export async function getStudentProfile(userId: string) {
  const [profile] = await db.select().from(students).where(eq(students.userId, userId)).limit(1)
  return profile ?? null
}

export async function getParentProfile(userId: string) {
  const [profile] = await db.select().from(parents).where(eq(parents.userId, userId)).limit(1)
  return profile ?? null
}

export async function listChildren(parentId: number) {
  return db
    .select({
      id: students.id,
      fullName: students.fullName,
      studentCode: students.studentCode,
      className: classes.name,
      section: classes.section,
    })
    .from(parentStudents)
    .innerJoin(students, eq(parentStudents.studentId, students.id))
    .leftJoin(classes, eq(students.classId, classes.id))
    .where(eq(parentStudents.parentId, parentId))
    .orderBy(asc(students.fullName))
}

// Teachers see only their own assignments; administrators see every class subject.
export async function listManageableClassSubjects(actor: CurrentUser) {
  return db
    .select({
      id: classSubjects.id,
      classId: classes.id,
      className: classes.name,
      section: classes.section,
      subjectName: subjects.name,
      teacherName: teachers.fullName,
    })
    .from(classSubjects)
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(classSubjects.teacherId, teachers.id))
    .where(actor.role === 'admin' ? undefined : eq(teachers.userId, actor.id))
    .orderBy(asc(classes.name), asc(classes.section), asc(subjects.name))
}

export async function listAnnouncementsFor(role: Role, limit = 25) {
  const visibleAudiences: AnnouncementAudience[] =
    role === 'admin' ? [...ANNOUNCEMENT_AUDIENCES] : ['all', AUDIENCE_FOR_ROLE[role]]

  return db
    .select()
    .from(announcements)
    .where(inArray(announcements.audience, visibleAudiences))
    .orderBy(desc(announcements.createdAt))
    .limit(limit)
}

export async function attendanceTotalsForStudents(studentIds: number[]) {
  const totals = new Map<number, AttendanceTotals>()
  if (studentIds.length === 0) return totals

  const rows = await db
    .select({
      studentId: attendance.studentId,
      status: attendance.status,
      count: sql<number>`count(*)::int`,
    })
    .from(attendance)
    .where(inArray(attendance.studentId, studentIds))
    .groupBy(attendance.studentId, attendance.status)

  for (const row of rows) {
    const entry = totals.get(row.studentId) ?? { present: 0, late: 0, total: 0 }
    if (row.status === 'present') entry.present += row.count
    if (row.status === 'late') entry.late += row.count
    entry.total += row.count
    totals.set(row.studentId, entry)
  }
  return totals
}

export async function publishedResultsForStudents(studentIds: number[]) {
  if (studentIds.length === 0) return []

  return db
    .select({
      resultId: examResults.id,
      studentId: examResults.studentId,
      studentName: students.fullName,
      examTitle: exams.title,
      term: exams.term,
      examDate: exams.examDate,
      subjectName: subjects.name,
      marks: examResults.marks,
      maxMarks: exams.maxMarks,
      remarks: examResults.remarks,
    })
    .from(examResults)
    .innerJoin(exams, eq(examResults.examId, exams.id))
    .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .innerJoin(students, eq(examResults.studentId, students.id))
    .where(and(inArray(examResults.studentId, studentIds), eq(exams.isPublished, true)))
    .orderBy(desc(exams.examDate))
}

export async function listClassStudents(classId: number) {
  return db
    .select({ id: students.id, fullName: students.fullName, studentCode: students.studentCode })
    .from(students)
    .where(eq(students.classId, classId))
    .orderBy(asc(students.fullName))
}

export async function getClassSummary(classId: number) {
  const [classInfo] = await db
    .select({
      id: classes.id,
      name: classes.name,
      section: classes.section,
      classTeacherName: teachers.fullName,
      classTeacherCode: teachers.employeeCode,
    })
    .from(classes)
    .leftJoin(teachers, eq(classes.classTeacherId, teachers.id))
    .where(eq(classes.id, classId))
    .limit(1)

  if (!classInfo) return null

  const classSubjectRows = await db
    .select({
      id: classSubjects.id,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherName: teachers.fullName,
      teacherSpecialization: teachers.specialization,
    })
    .from(classSubjects)
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(classSubjects.teacherId, teachers.id))
    .where(eq(classSubjects.classId, classId))
    .orderBy(asc(subjects.name))

  return { ...classInfo, subjects: classSubjectRows }
}

// Notes about a student's condition/behavior written by teachers for parents only (never shown to students).
export async function parentStudentNotesForChildren(studentIds: number[]) {
  if (studentIds.length === 0) return []

  return db
    .select({
      id: studentNotes.id,
      studentId: studentNotes.studentId,
      studentName: students.fullName,
      subjectName: subjects.name,
      className: classes.name,
      section: classes.section,
      teacherName: teachers.fullName,
      authorName: user.name,
      condition: studentNotes.condition,
      note: studentNotes.note,
      createdAt: studentNotes.createdAt,
    })
    .from(studentNotes)
    .innerJoin(students, eq(studentNotes.studentId, students.id))
    .leftJoin(classSubjects, eq(studentNotes.classSubjectId, classSubjects.id))
    .leftJoin(classes, eq(classSubjects.classId, classes.id))
    .leftJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(studentNotes.teacherId, teachers.id))
    .leftJoin(user, eq(studentNotes.authorUserId, user.id))
    .where(inArray(studentNotes.studentId, studentIds))
    .orderBy(desc(studentNotes.createdAt))
}

export async function listStudentNotesForActor(actor: CurrentUser, assignmentIds: number[]) {
  const teacher = actor.role === 'teacher' ? await getTeacherProfile(actor.id) : null
  const filter =
    actor.role === 'admin'
      ? undefined
      : or(
          eq(studentNotes.authorUserId, actor.id),
          ...(teacher ? [eq(studentNotes.teacherId, teacher.id)] : []),
          ...(assignmentIds.length > 0 ? [inArray(studentNotes.classSubjectId, assignmentIds)] : []),
        )

  return db
    .select({
      id: studentNotes.id,
      studentId: studentNotes.studentId,
      studentName: students.fullName,
      studentCode: students.studentCode,
      classSubjectId: studentNotes.classSubjectId,
      subjectName: subjects.name,
      className: classes.name,
      section: classes.section,
      authorUserId: studentNotes.authorUserId,
      teacherName: teachers.fullName,
      authorName: user.name,
      condition: studentNotes.condition,
      note: studentNotes.note,
      createdAt: studentNotes.createdAt,
    })
    .from(studentNotes)
    .innerJoin(students, eq(studentNotes.studentId, students.id))
    .leftJoin(classSubjects, eq(studentNotes.classSubjectId, classSubjects.id))
    .leftJoin(classes, eq(classSubjects.classId, classes.id))
    .leftJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(studentNotes.teacherId, teachers.id))
    .leftJoin(user, eq(studentNotes.authorUserId, user.id))
    .where(filter)
    .orderBy(desc(studentNotes.createdAt))
}

export async function listParentCommentsForActor(actor: CurrentUser, assignmentIds: number[]) {
  const teacher = actor.role === 'teacher' ? await getTeacherProfile(actor.id) : null
  const filter =
    actor.role === 'admin'
      ? undefined
      : or(
          eq(parentComments.authorUserId, actor.id),
          ...(teacher ? [eq(parentComments.teacherId, teacher.id)] : []),
          ...(assignmentIds.length > 0 ? [inArray(parentComments.classSubjectId, assignmentIds)] : []),
          and(isNull(parentComments.teacherId), isNull(parentComments.classSubjectId)),
        )

  return db
    .select({
      id: parentComments.id,
      studentNoteId: parentComments.studentNoteId,
      parentId: parentComments.parentId,
      parentName: parents.fullName,
      authorUserId: parentComments.authorUserId,
      authorName: user.name,
      studentId: parentComments.studentId,
      studentName: students.fullName,
      studentCode: students.studentCode,
      className: classes.name,
      section: classes.section,
      subjectName: subjects.name,
      teacherId: parentComments.teacherId,
      teacherName: teachers.fullName,
      comment: parentComments.comment,
      createdAt: parentComments.createdAt,
    })
    .from(parentComments)
    .innerJoin(parents, eq(parentComments.parentId, parents.id))
    .leftJoin(user, eq(parentComments.authorUserId, user.id))
    .leftJoin(students, eq(parentComments.studentId, students.id))
    .leftJoin(classSubjects, eq(parentComments.classSubjectId, classSubjects.id))
    .leftJoin(classes, eq(classSubjects.classId, classes.id))
    .leftJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(parentComments.teacherId, teachers.id))
    .where(filter)
    .orderBy(desc(parentComments.createdAt))
}

export async function listParentCommentsForParent(parentId: number) {
  return db
    .select({
      id: parentComments.id,
      studentNoteId: parentComments.studentNoteId,
      parentId: parentComments.parentId,
      parentName: parents.fullName,
      authorUserId: parentComments.authorUserId,
      authorName: user.name,
      studentId: parentComments.studentId,
      studentName: students.fullName,
      className: classes.name,
      section: classes.section,
      subjectName: subjects.name,
      teacherId: parentComments.teacherId,
      teacherName: teachers.fullName,
      comment: parentComments.comment,
      createdAt: parentComments.createdAt,
    })
    .from(parentComments)
    .innerJoin(parents, eq(parentComments.parentId, parents.id))
    .leftJoin(user, eq(parentComments.authorUserId, user.id))
    .leftJoin(students, eq(parentComments.studentId, students.id))
    .leftJoin(classSubjects, eq(parentComments.classSubjectId, classSubjects.id))
    .leftJoin(classes, eq(classSubjects.classId, classes.id))
    .leftJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .leftJoin(teachers, eq(parentComments.teacherId, teachers.id))
    .where(eq(parentComments.parentId, parentId))
    .orderBy(desc(parentComments.createdAt))
}

export async function listAllTeachersForNotes() {
  return db
    .select({
      id: teachers.id,
      fullName: teachers.fullName,
      specialization: teachers.specialization,
    })
    .from(teachers)
    .orderBy(asc(teachers.fullName))
}

export async function listAllStudentsForNotes() {
  return db
    .select({
      id: students.id,
      fullName: students.fullName,
      studentCode: students.studentCode,
      classId: students.classId,
      className: classes.name,
      section: classes.section,
    })
    .from(students)
    .leftJoin(classes, eq(students.classId, classes.id))
    .orderBy(asc(students.fullName))
}
