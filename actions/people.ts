'use server'

import { and, eq, isNull } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { ActionResult } from '@/lib/action-result'
import { createAuthAccount, linkAccountByEmail, rollbackAuthAccount } from '@/lib/accounts'
import { logActivity } from '@/lib/activity'
import { db } from '@/lib/db'
import {
  academicYears,
  classSubjects,
  classes,
  parentStudents,
  parents,
  students,
  subjects,
  teachers,
  user,
} from '@/lib/db/schema'
import { ROLES, STUDENT_STATUSES, type Role } from '@/lib/constants'
import {
  databaseErrorResult,
  optionalDate,
  optionalEmail,
  optionalId,
  optionalPassword,
  optionalText,
  parseForm,
  requiredDate,
  requiredEmail,
  requiredId,
  requiredPassword,
  requiredText,
} from '@/lib/forms'
import { authorize } from '@/lib/session'

const ADMIN_ONLY: ActionResult = { ok: false, message: 'Only administrators can make this change.' }

const studentSchema = z.object({
  studentCode: requiredText('Student code'),
  fullName: requiredText('Full name', 2),
  dateOfBirth: optionalDate,
  gender: optionalText,
  phone: optionalText,
  address: optionalText,
  classId: optionalId,
  accountEmail: optionalEmail,
  accountPassword: optionalPassword,
})

const studentUpdateSchema = z.object({
  studentId: requiredId('Student'),
  classId: optionalId,
  status: z.enum(STUDENT_STATUSES, { message: 'Choose a valid status' }),
})

const linkAccountSchema = z.object({
  studentId: requiredId('Student'),
  accountEmail: requiredEmail('Account email'),
  accountPassword: optionalPassword,
})

const teacherSchema = z.object({
  fullName: requiredText('Full name', 2),
  employeeCode: requiredText('Employee code'),
  specialization: optionalText,
  phone: optionalText,
  accountEmail: optionalEmail,
  accountPassword: optionalPassword,
})

const parentSchema = z.object({
  fullName: requiredText('Full name', 2),
  phone: optionalText,
  accountEmail: optionalEmail,
  accountPassword: optionalPassword,
})

const accountCreateSchema = z.object({
  name: requiredText('Full name', 2),
  email: requiredEmail('Email'),
  password: requiredPassword,
  role: z.enum(ROLES, { message: 'Choose a valid role' }),
})

const accountRoleSchema = z.object({
  userId: requiredText('Account'),
  role: z.enum(ROLES, { message: 'Choose a valid role' }),
})

const parentLinkSchema = z.object({
  parentId: requiredId('Parent'),
  studentId: requiredId('Student'),
  relationship: requiredText('Relationship'),
})

const academicYearSchema = z
  .object({
    name: requiredText('Year name'),
    startDate: requiredDate('Start date'),
    endDate: requiredDate('End date'),
    isCurrent: z.string().optional().transform((value) => value === 'on'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be on or after the start date.',
  })

const subjectSchema = z.object({
  name: requiredText('Subject name'),
  code: requiredText('Subject code'),
})

const classSchema = z.object({
  name: requiredText('Class name'),
  section: requiredText('Section'),
  academicYearId: requiredId('Academic year'),
  classTeacherId: optionalId,
})

const assignmentSchema = z.object({
  classId: requiredId('Class'),
  subjectId: requiredId('Subject'),
  teacherId: optionalId,
})

const studentClassAssignmentSchema = z.object({
  studentId: requiredId('Student'),
  classId: optionalId,
})

function idFrom(formData: FormData, field: string): number | null {
  const value = Number(formData.get(field))
  return Number.isInteger(value) && value > 0 ? value : null
}

type TxExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0]

async function createProfileWithOptionalAccount({
  name,
  accountEmail,
  accountPassword,
  role,
  uniqueMessage,
  precheck,
  insertProfile,
}: {
  name: string
  accountEmail: string | null
  accountPassword: string | null
  role: Role
  uniqueMessage: string
  precheck?: () => Promise<string | null>
  insertProfile: (tx: TxExecutor, userId: string | null) => Promise<void>
}): Promise<ActionResult | null> {
  if (accountPassword && !accountEmail) {
    return { ok: false, message: 'Enter a sign-in email along with the initial password.' }
  }

  if (precheck) {
    const precheckError = await precheck()
    if (precheckError) return { ok: false, message: precheckError }
  }

  let createdUserId: string | null = null
  if (accountEmail && accountPassword) {
    const created = await createAuthAccount({
      name,
      email: accountEmail,
      password: accountPassword,
      role,
    })
    if (!created.ok) return { ok: false, message: created.message }
    createdUserId = created.userId
  }

  try {
    const linkError = await db.transaction(async (tx) => {
      let userId = createdUserId
      if (!userId && accountEmail) {
        const link = await linkAccountByEmail(accountEmail, role, tx)
        if (!link.ok) return link.message
        userId = link.userId
      }
      await insertProfile(tx, userId)
      return null
    })
    if (linkError) {
      if (createdUserId) await rollbackAuthAccount(createdUserId)
      return { ok: false, message: linkError }
    }
    return null
  } catch (error) {
    if (createdUserId) await rollbackAuthAccount(createdUserId)
    return databaseErrorResult(error, uniqueMessage)
  }
}

export async function createStudent(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(studentSchema, formData)
  if (!parsed.ok) return parsed.result

  const errorResult = await createProfileWithOptionalAccount({
    name: parsed.data.fullName,
    accountEmail: parsed.data.accountEmail,
    accountPassword: parsed.data.accountPassword,
    role: 'student',
    uniqueMessage: 'A student with this code or account already exists.',
    precheck: async () => {
      const [existing] = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.studentCode, parsed.data.studentCode))
        .limit(1)
      return existing ? 'A student with this student code already exists.' : null
    },
    insertProfile: async (tx, userId) => {
      const [created] = await tx
        .insert(students)
        .values({
          userId,
          studentCode: parsed.data.studentCode,
          fullName: parsed.data.fullName,
          dateOfBirth: parsed.data.dateOfBirth,
          gender: parsed.data.gender,
          phone: parsed.data.phone,
          address: parsed.data.address,
          classId: parsed.data.classId,
        })
        .returning({ id: students.id })

      await logActivity(
        {
          actorUserId: actor.id,
          action: 'student.created',
          entityType: 'student',
          entityId: created.id,
          details: parsed.data.fullName,
        },
        tx,
      )
    },
  })
  if (errorResult) return errorResult

  revalidatePath('/students')
  revalidatePath('/accounts')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Student added.' }
}

export async function updateStudent(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(studentUpdateSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    const [updated] = await db
      .update(students)
      .set({ classId: parsed.data.classId, status: parsed.data.status })
      .where(eq(students.id, parsed.data.studentId))
      .returning({ id: students.id })
    if (!updated) return { ok: false, message: 'Student not found.' }
  } catch (error) {
    return databaseErrorResult(error, 'This update conflicts with existing records.')
  }

  await logActivity({
    actorUserId: actor.id,
    action: 'student.updated',
    entityType: 'student',
    entityId: parsed.data.studentId,
  })
  revalidatePath(`/students/${parsed.data.studentId}`)
  revalidatePath('/students')
  revalidatePath('/attendance')
  revalidatePath('/exams')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Student details saved.' }
}

export async function linkStudentAccount(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(linkAccountSchema, formData)
  if (!parsed.ok) return parsed.result

  const [existingStudent] = await db
    .select({ fullName: students.fullName, userId: students.userId })
    .from(students)
    .where(eq(students.id, parsed.data.studentId))
    .limit(1)
  if (!existingStudent) return { ok: false, message: 'Student not found.' }
  if (existingStudent.userId) return { ok: false, message: 'This student already has a sign-in account.' }

  let createdUserId: string | null = null
  if (parsed.data.accountPassword) {
    const created = await createAuthAccount({
      name: existingStudent.fullName,
      email: parsed.data.accountEmail,
      password: parsed.data.accountPassword,
      role: 'student',
    })
    if (!created.ok) return { ok: false, message: created.message }
    createdUserId = created.userId
  }

  try {
    const linkError = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ userId: students.userId })
        .from(students)
        .where(eq(students.id, parsed.data.studentId))
        .limit(1)
      if (!current) return 'Student not found.'
      if (current.userId) return 'This student already has a sign-in account.'

      let userId = createdUserId
      if (!userId) {
        const link = await linkAccountByEmail(parsed.data.accountEmail, 'student', tx)
        if (!link.ok) return link.message
        if (!link.userId) return 'Enter the email the student signed up with.'
        userId = link.userId
      }

      const [updated] = await tx
        .update(students)
        .set({ userId })
        .where(and(eq(students.id, parsed.data.studentId), isNull(students.userId)))
        .returning({ id: students.id })
      if (!updated) return 'This student already has a sign-in account.'

      await logActivity(
        {
          actorUserId: actor.id,
          action: createdUserId ? 'student.account_created' : 'student.account_linked',
          entityType: 'student',
          entityId: parsed.data.studentId,
        },
        tx,
      )
      return null
    })
    if (linkError) {
      if (createdUserId) await rollbackAuthAccount(createdUserId)
      return { ok: false, message: linkError }
    }
  } catch (error) {
    if (createdUserId) await rollbackAuthAccount(createdUserId)
    return databaseErrorResult(error, 'That account is already linked to another profile.')
  }

  revalidatePath(`/students/${parsed.data.studentId}`)
  revalidatePath('/students')
  revalidatePath('/accounts')
  return { ok: true, message: createdUserId ? 'Sign-in account opened and linked.' : 'Account linked to student.' }
}

export async function deleteStudent(formData: FormData): Promise<void> {
  const actor = await authorize(['admin'])
  const studentId = idFrom(formData, 'studentId')
  if (!actor || studentId === null) return

  const [deleted] = await db.delete(students).where(eq(students.id, studentId)).returning({ id: students.id })
  if (!deleted) return

  await logActivity({ actorUserId: actor.id, action: 'student.deleted', entityType: 'student', entityId: studentId })
  revalidatePath('/students')
  revalidatePath('/attendance')
  revalidatePath('/exams')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
}

export async function createTeacher(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(teacherSchema, formData)
  if (!parsed.ok) return parsed.result

  const errorResult = await createProfileWithOptionalAccount({
    name: parsed.data.fullName,
    accountEmail: parsed.data.accountEmail,
    accountPassword: parsed.data.accountPassword,
    role: 'teacher',
    uniqueMessage: 'A teacher with this employee code or account already exists.',
    precheck: async () => {
      const [existing] = await db
        .select({ id: teachers.id })
        .from(teachers)
        .where(eq(teachers.employeeCode, parsed.data.employeeCode))
        .limit(1)
      return existing ? 'A teacher with this employee code already exists.' : null
    },
    insertProfile: async (tx, userId) => {
      const [created] = await tx
        .insert(teachers)
        .values({
          userId,
          fullName: parsed.data.fullName,
          employeeCode: parsed.data.employeeCode,
          specialization: parsed.data.specialization,
          phone: parsed.data.phone,
        })
        .returning({ id: teachers.id })

      await logActivity(
        {
          actorUserId: actor.id,
          action: 'teacher.created',
          entityType: 'teacher',
          entityId: created.id,
          details: parsed.data.fullName,
        },
        tx,
      )
    },
  })
  if (errorResult) return errorResult

  revalidatePath('/teachers')
  revalidatePath('/classes')
  revalidatePath('/accounts')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Teacher added.' }
}

export async function deleteTeacher(formData: FormData): Promise<void> {
  const actor = await authorize(['admin'])
  const teacherId = idFrom(formData, 'teacherId')
  if (!actor || teacherId === null) return

  const [deleted] = await db.delete(teachers).where(eq(teachers.id, teacherId)).returning({ id: teachers.id })
  if (!deleted) return

  await logActivity({ actorUserId: actor.id, action: 'teacher.deleted', entityType: 'teacher', entityId: teacherId })
  revalidatePath('/teachers')
  revalidatePath('/classes')
  revalidatePath('/attendance')
  revalidatePath('/exams')
  revalidatePath('/dashboard')
}

export async function createParent(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(parentSchema, formData)
  if (!parsed.ok) return parsed.result

  const errorResult = await createProfileWithOptionalAccount({
    name: parsed.data.fullName,
    accountEmail: parsed.data.accountEmail,
    accountPassword: parsed.data.accountPassword,
    role: 'parent',
    uniqueMessage: 'This parent account is already linked to a profile.',
    insertProfile: async (tx, userId) => {
      const [created] = await tx
        .insert(parents)
        .values({
          userId,
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
        })
        .returning({ id: parents.id })

      await logActivity(
        {
          actorUserId: actor.id,
          action: 'parent.created',
          entityType: 'parent',
          entityId: created.id,
          details: parsed.data.fullName,
        },
        tx,
      )
    },
  })
  if (errorResult) return errorResult

  revalidatePath('/parents')
  revalidatePath('/accounts')
  return { ok: true, message: 'Parent added.' }
}

export async function createAccount(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(accountCreateSchema, formData)
  if (!parsed.ok) return parsed.result

  const created = await createAuthAccount(parsed.data)
  if (!created.ok) return { ok: false, message: created.message }

  await logActivity({
    actorUserId: actor.id,
    action: 'account.created',
    entityType: 'user',
    entityId: created.userId,
    details: `${parsed.data.email} (${parsed.data.role})`,
  })
  revalidatePath('/accounts')
  return { ok: true, message: 'Account opened.' }
}

export async function updateAccountRole(formData: FormData): Promise<void> {
  const actor = await authorize(['admin'])
  if (!actor) return

  const parsed = parseForm(accountRoleSchema, formData)
  if (!parsed.ok) return
  if (parsed.data.userId === actor.id && parsed.data.role !== 'admin') return

  const [updated] = await db
    .update(user)
    .set({ role: parsed.data.role, updatedAt: new Date() })
    .where(eq(user.id, parsed.data.userId))
    .returning({ id: user.id })
  if (!updated) return

  await logActivity({
    actorUserId: actor.id,
    action: 'account.role_updated',
    entityType: 'user',
    entityId: parsed.data.userId,
    details: parsed.data.role,
  })
  revalidatePath('/accounts')
}

export async function deleteParent(formData: FormData): Promise<void> {
  const actor = await authorize(['admin'])
  const parentId = idFrom(formData, 'parentId')
  if (!actor || parentId === null) return

  const [deleted] = await db.delete(parents).where(eq(parents.id, parentId)).returning({ id: parents.id })
  if (!deleted) return

  await logActivity({ actorUserId: actor.id, action: 'parent.deleted', entityType: 'parent', entityId: parentId })
  revalidatePath('/parents')
  revalidatePath('/students')
}

export async function linkParentToStudent(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(parentLinkSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    await db
      .insert(parentStudents)
      .values({
        parentId: parsed.data.parentId,
        studentId: parsed.data.studentId,
        relationship: parsed.data.relationship,
      })
      .onConflictDoUpdate({
        target: [parentStudents.parentId, parentStudents.studentId],
        set: { relationship: parsed.data.relationship },
      })
  } catch (error) {
    return databaseErrorResult(error, 'This parent is already linked to the student.')
  }

  revalidatePath(`/students/${parsed.data.studentId}`)
  revalidatePath('/parents')
  return { ok: true, message: 'Parent linked to student.' }
}

export async function unlinkParentFromStudent(formData: FormData): Promise<void> {
  const actor = await authorize(['admin'])
  const parentId = idFrom(formData, 'parentId')
  const studentId = idFrom(formData, 'studentId')
  if (!actor || parentId === null || studentId === null) return

  await db
    .delete(parentStudents)
    .where(and(eq(parentStudents.parentId, parentId), eq(parentStudents.studentId, studentId)))
  revalidatePath(`/students/${studentId}`)
  revalidatePath('/parents')
}

export async function createAcademicYear(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(academicYearSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    await db.transaction(async (tx) => {
      if (parsed.data.isCurrent) {
        await tx.update(academicYears).set({ isCurrent: false })
      }
      await tx.insert(academicYears).values({
        name: parsed.data.name,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        isCurrent: parsed.data.isCurrent,
      })
    })
  } catch (error) {
    return databaseErrorResult(error, 'An academic year with this name already exists.')
  }

  revalidatePath('/classes')
  return { ok: true, message: 'Academic year saved.' }
}

export async function createSubject(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(subjectSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    await db.insert(subjects).values({ name: parsed.data.name, code: parsed.data.code })
  } catch (error) {
    return databaseErrorResult(error, 'A subject with this name or code already exists.')
  }

  revalidatePath('/classes')
  return { ok: true, message: 'Subject added.' }
}

export async function createClass(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(classSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    await db.insert(classes).values({
      name: parsed.data.name,
      section: parsed.data.section,
      academicYearId: parsed.data.academicYearId,
      classTeacherId: parsed.data.classTeacherId,
    })
  } catch (error) {
    return databaseErrorResult(error, 'This class already exists for that academic year.')
  }

  revalidatePath('/classes')
  return { ok: true, message: 'Class created.' }
}

export async function assignSubjectToClass(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(assignmentSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    await db
      .insert(classSubjects)
      .values({
        classId: parsed.data.classId,
        subjectId: parsed.data.subjectId,
        teacherId: parsed.data.teacherId,
      })
      .onConflictDoUpdate({
        target: [classSubjects.classId, classSubjects.subjectId],
        set: { teacherId: parsed.data.teacherId },
      })
  } catch (error) {
    return databaseErrorResult(error, 'This subject could not be assigned to the class.')
  }

  revalidatePath('/classes')
  revalidatePath('/attendance')
  revalidatePath('/exams')
  revalidatePath('/students')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Subject assigned.' }
}

export async function assignStudentToClass(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await authorize(['admin'])
  if (!actor) return ADMIN_ONLY

  const parsed = parseForm(studentClassAssignmentSchema, formData)
  if (!parsed.ok) return parsed.result

  try {
    const [updated] = await db
      .update(students)
      .set({ classId: parsed.data.classId })
      .where(eq(students.id, parsed.data.studentId))
      .returning({ id: students.id, fullName: students.fullName })
    if (!updated) return { ok: false, message: 'Student not found.' }

    await logActivity({
      actorUserId: actor.id,
      action: 'student.class_assigned',
      entityType: 'student',
      entityId: updated.id,
      details: updated.fullName,
    })
  } catch (error) {
    return databaseErrorResult(error, 'Could not assign the student to that class.')
  }

  revalidatePath('/classes')
  revalidatePath('/students')
  revalidatePath(`/students/${parsed.data.studentId}`)
  revalidatePath('/attendance')
  revalidatePath('/exams')
  revalidatePath('/dashboard')
  return { ok: true, message: 'Student class updated.' }
}
