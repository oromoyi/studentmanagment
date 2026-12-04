export const ROLES = ['admin', 'teacher', 'student', 'parent'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
}

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'excused'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
  excused: 'Excused',
}

export const STUDENT_STATUSES = ['active', 'inactive', 'graduated'] as const
export type StudentStatus = (typeof STUDENT_STATUSES)[number]

export const ANNOUNCEMENT_AUDIENCES = ['all', 'teachers', 'students', 'parents'] as const
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number]

export const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'Everyone',
  teachers: 'Teachers',
  students: 'Students',
  parents: 'Parents',
}

export const STUDENT_CONDITIONS = [
  'clever',
  'hardworking',
  'improving',
  'lazy',
  'needs_support',
  'inattentive',
  'behavior',
  'other',
] as const
export type StudentCondition = (typeof STUDENT_CONDITIONS)[number]

export const STUDENT_CONDITION_LABELS: Record<StudentCondition, string> = {
  clever: 'Clever / Quick learner',
  hardworking: 'Hardworking / Attentive',
  improving: 'Improving',
  lazy: 'Lazy / Low effort',
  needs_support: 'Needs extra support',
  inattentive: 'Distracted / Inattentive',
  behavior: 'Behavior concern',
  other: 'Other observation',
}
