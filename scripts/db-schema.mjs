import { getMigrations } from 'better-auth/db/migration'

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS academic_years (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_current boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS subjects (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS teachers (
  id serial PRIMARY KEY,
  user_id text UNIQUE REFERENCES "user"(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  employee_code text NOT NULL UNIQUE,
  phone text,
  specialization text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS classes (
  id serial PRIMARY KEY,
  name text NOT NULL,
  section text NOT NULL,
  academic_year_id integer NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  CONSTRAINT classes_name_section_year_unique UNIQUE (name, section, academic_year_id)
);

CREATE TABLE IF NOT EXISTS students (
  id serial PRIMARY KEY,
  user_id text UNIQUE REFERENCES "user"(id) ON DELETE SET NULL,
  student_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  date_of_birth date,
  gender text,
  phone text,
  address text,
  class_id integer REFERENCES classes(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parents (
  id serial PRIMARY KEY,
  user_id text UNIQUE REFERENCES "user"(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parent_students (
  parent_id integer NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'guardian',
  PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS class_subjects (
  id serial PRIMARY KEY,
  class_id integer NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id integer NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  CONSTRAINT class_subjects_class_subject_unique UNIQUE (class_id, subject_id)
);

CREATE TABLE IF NOT EXISTS attendance (
  id serial PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_subject_id integer NOT NULL REFERENCES class_subjects(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  status text NOT NULL,
  marked_by_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  CONSTRAINT attendance_student_subject_date_unique UNIQUE (student_id, class_subject_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS exams (
  id serial PRIMARY KEY,
  class_subject_id integer NOT NULL REFERENCES class_subjects(id) ON DELETE CASCADE,
  title text NOT NULL,
  term text NOT NULL,
  exam_date date NOT NULL,
  max_marks integer NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_results (
  id serial PRIMARY KEY,
  exam_id integer NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  marks numeric(6, 2) NOT NULL,
  remarks text,
  CONSTRAINT exam_results_exam_student_unique UNIQUE (exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id serial PRIMARY KEY,
  title text NOT NULL,
  body text NOT NULL,
  audience text NOT NULL,
  author_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id serial PRIMARY KEY,
  actor_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_notes (
  id serial PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_subject_id integer REFERENCES class_subjects(id) ON DELETE CASCADE,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  author_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  condition text NOT NULL,
  note text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parent_comments (
  id serial PRIMARY KEY,
  student_note_id integer REFERENCES student_notes(id) ON DELETE CASCADE,
  parent_id integer NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  student_id integer REFERENCES students(id) ON DELETE CASCADE,
  class_subject_id integer REFERENCES class_subjects(id) ON DELETE CASCADE,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  author_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  comment text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE student_notes ALTER COLUMN class_subject_id DROP NOT NULL;
ALTER TABLE parent_comments ALTER COLUMN class_subject_id DROP NOT NULL;
ALTER TABLE parent_comments ALTER COLUMN student_id DROP NOT NULL;
ALTER TABLE parent_comments ADD COLUMN IF NOT EXISTS teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL;
ALTER TABLE parent_comments ADD COLUMN IF NOT EXISTS author_user_id text REFERENCES "user"(id) ON DELETE SET NULL;
`

export async function ensureDatabaseSchema(pool) {
  const { runMigrations } = await getMigrations({
    database: pool,
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'student',
          input: false,
        },
      },
    },
  })
  await runMigrations()
  await pool.query(SCHEMA_SQL)
}
