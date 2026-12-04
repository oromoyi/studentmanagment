import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'

// Better Auth owns the user table; the other auth tables are managed by Better Auth directly.
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('student'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const academicYears = pgTable('academic_years', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  startDate: date('start_date', { mode: 'string' }).notNull(),
  endDate: date('end_date', { mode: 'string' }).notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
})

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
})

export const teachers = pgTable('teachers', {
  id: serial('id').primaryKey(),
  userId: text('user_id')
    .unique()
    .references(() => user.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  employeeCode: text('employee_code').notNull().unique(),
  phone: text('phone'),
  specialization: text('specialization'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const classes = pgTable(
  'classes',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    section: text('section').notNull(),
    academicYearId: integer('academic_year_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'cascade' }),
    classTeacherId: integer('class_teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  },
  (table) => [unique('classes_name_section_year_unique').on(table.name, table.section, table.academicYearId)],
)

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: text('user_id')
    .unique()
    .references(() => user.id, { onDelete: 'set null' }),
  studentCode: text('student_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  dateOfBirth: date('date_of_birth', { mode: 'string' }),
  gender: text('gender'),
  phone: text('phone'),
  address: text('address'),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  userId: text('user_id')
    .unique()
    .references(() => user.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phone: text('phone'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const parentStudents = pgTable(
  'parent_students',
  {
    parentId: integer('parent_id')
      .notNull()
      .references(() => parents.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    relationship: text('relationship').notNull().default('guardian'),
  },
  (table) => [primaryKey({ columns: [table.parentId, table.studentId] })],
)

export const classSubjects = pgTable(
  'class_subjects',
  {
    id: serial('id').primaryKey(),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    subjectId: integer('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  },
  (table) => [unique('class_subjects_class_subject_unique').on(table.classId, table.subjectId)],
)

export const attendance = pgTable(
  'attendance',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    classSubjectId: integer('class_subject_id')
      .notNull()
      .references(() => classSubjects.id, { onDelete: 'cascade' }),
    attendanceDate: date('attendance_date', { mode: 'string' }).notNull(),
    status: text('status').notNull(),
    markedByUserId: text('marked_by_user_id').references(() => user.id, { onDelete: 'set null' }),
  },
  (table) => [
    unique('attendance_student_subject_date_unique').on(
      table.studentId,
      table.classSubjectId,
      table.attendanceDate,
    ),
  ],
)

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  classSubjectId: integer('class_subject_id')
    .notNull()
    .references(() => classSubjects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  term: text('term').notNull(),
  examDate: date('exam_date', { mode: 'string' }).notNull(),
  maxMarks: integer('max_marks').notNull(),
  isPublished: boolean('is_published').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const examResults = pgTable(
  'exam_results',
  {
    id: serial('id').primaryKey(),
    examId: integer('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    marks: numeric('marks', { precision: 6, scale: 2 }).notNull(),
    remarks: text('remarks'),
  },
  (table) => [unique('exam_results_exam_student_unique').on(table.examId, table.studentId)],
)

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  audience: text('audience').notNull(),
  authorUserId: text('author_user_id').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: text('details'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const studentNotes = pgTable('student_notes', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  classSubjectId: integer('class_subject_id').references(() => classSubjects.id, { onDelete: 'cascade' }),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  authorUserId: text('author_user_id').references(() => user.id, { onDelete: 'set null' }),
  condition: text('condition').notNull(),
  note: text('note').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const parentComments = pgTable('parent_comments', {
  id: serial('id').primaryKey(),
  studentNoteId: integer('student_note_id').references(() => studentNotes.id, { onDelete: 'cascade' }),
  parentId: integer('parent_id')
    .notNull()
    .references(() => parents.id, { onDelete: 'cascade' }),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
  classSubjectId: integer('class_subject_id').references(() => classSubjects.id, { onDelete: 'cascade' }),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  authorUserId: text('author_user_id').references(() => user.id, { onDelete: 'set null' }),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
