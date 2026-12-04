import { asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  activityLogs,
  attendance,
  classSubjects,
  classes,
  examResults,
  exams,
  students,
  subjects,
} from '@/lib/db/schema'
import { attendanceRate } from '@/lib/grading'

export async function attendanceRateByClass() {
  const rows = await db
    .select({
      classId: classes.id,
      label: sql<string>`${classes.name} || ' ' || ${classes.section}`,
      status: attendance.status,
      count: sql<number>`count(*)::int`,
    })
    .from(attendance)
    .innerJoin(classSubjects, eq(attendance.classSubjectId, classSubjects.id))
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .groupBy(classes.id, classes.name, classes.section, attendance.status)
    .orderBy(asc(classes.name), asc(classes.section))

  const byClass = new Map<number, { label: string; present: number; late: number; total: number }>()
  for (const row of rows) {
    const entry = byClass.get(row.classId) ?? { label: row.label, present: 0, late: 0, total: 0 }
    if (row.status === 'present') entry.present += row.count
    if (row.status === 'late') entry.late += row.count
    entry.total += row.count
    byClass.set(row.classId, entry)
  }

  return [...byClass.values()].map((entry) => ({
    label: entry.label,
    rate: attendanceRate(entry),
    total: entry.total,
  }))
}

export async function averageScoreBySubject() {
  const rows = await db
    .select({
      subject: subjects.name,
      average: sql<number>`round(avg(${examResults.marks} * 100.0 / ${exams.maxMarks})::numeric, 1)::float`,
      results: sql<number>`count(*)::int`,
    })
    .from(examResults)
    .innerJoin(exams, eq(examResults.examId, exams.id))
    .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .where(eq(exams.isPublished, true))
    .groupBy(subjects.name)
    .orderBy(asc(subjects.name))

  return rows
}

export async function attendanceRecordsForExport() {
  return db
    .select({
      studentCode: students.studentCode,
      studentName: students.fullName,
      className: classes.name,
      section: classes.section,
      subject: subjects.name,
      date: attendance.attendanceDate,
      status: attendance.status,
    })
    .from(attendance)
    .innerJoin(students, eq(attendance.studentId, students.id))
    .innerJoin(classSubjects, eq(attendance.classSubjectId, classSubjects.id))
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .orderBy(asc(classes.name), asc(students.fullName), desc(attendance.attendanceDate))
}

export async function gradeRecordsForExport() {
  return db
    .select({
      studentCode: students.studentCode,
      studentName: students.fullName,
      subject: subjects.name,
      examTitle: exams.title,
      term: exams.term,
      examDate: exams.examDate,
      marks: examResults.marks,
      maxMarks: exams.maxMarks,
    })
    .from(examResults)
    .innerJoin(students, eq(examResults.studentId, students.id))
    .innerJoin(exams, eq(examResults.examId, exams.id))
    .innerJoin(classSubjects, eq(exams.classSubjectId, classSubjects.id))
    .innerJoin(subjects, eq(classSubjects.subjectId, subjects.id))
    .where(eq(exams.isPublished, true))
    .orderBy(asc(students.fullName), desc(exams.examDate))
}

export async function recentActivity(limit = 15) {
  return db
    .select()
    .from(activityLogs)
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit)
}
