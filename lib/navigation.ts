import type { Role } from '@/lib/constants'

export type SubNavItem = { href: string; label: string }
export type NavItem = { href: string; label: string; children?: SubNavItem[] }

const ANNOUNCEMENTS_READONLY: NavItem = {
  href: '/announcements',
  label: 'Announcements',
  children: [{ href: '/announcements', label: 'All Notices' }],
}

const ANNOUNCEMENTS_MANAGE: NavItem = {
  href: '/announcements',
  label: 'Announcements',
  children: [
    { href: '/announcements', label: 'All Notices' },
    { href: '/announcements?view=post', label: 'Post Announcement' },
  ],
}

const NAVIGATION: Record<Role, NavItem[]> = {
  admin: [
    {
      href: '/dashboard',
      label: 'Overview',
      children: [{ href: '/dashboard', label: 'School Summary' }],
    },
    {
      href: '/students',
      label: 'Students',
      children: [
        { href: '/students', label: 'Student Directory' },
        { href: '/students?view=add', label: 'Add Student' },
      ],
    },
    {
      href: '/parents',
      label: 'Parents',
      children: [
        { href: '/parents', label: 'Parent Directory' },
        { href: '/parents?view=add', label: 'Add Parent' },
      ],
    },
    {
      href: '/teachers',
      label: 'Teachers',
      children: [
        { href: '/teachers', label: 'Teacher Directory' },
        { href: '/teachers?view=add', label: 'Add Teacher' },
      ],
    },
    {
      href: '/classes',
      label: 'Classes',
      children: [
        { href: '/classes', label: 'Class Directory' },
        { href: '/classes?view=setup', label: 'Years, Subjects & Classes' },
        { href: '/classes?view=assign-subject', label: 'Assign Subject Teacher' },
        { href: '/classes?view=assign-student', label: 'Assign Student to Class' },
      ],
    },
    {
      href: '/attendance',
      label: 'Attendance',
      children: [{ href: '/attendance', label: 'Open Register' }],
    },
    {
      href: '/exams',
      label: 'Exams',
      children: [
        { href: '/exams', label: 'Exam List & Scores' },
        { href: '/exams?view=create', label: 'Create Exam' },
      ],
    },
    {
      href: '/notes',
      label: 'Student notes',
      children: [
        { href: '/notes', label: 'Observations & Replies' },
        { href: '/notes?view=comments', label: 'Parent Comments' },
        { href: '/notes?view=write', label: 'Write Observation' },
      ],
    },
    ANNOUNCEMENTS_MANAGE,
    {
      href: '/reports',
      label: 'Reports',
      children: [
        { href: '/reports', label: 'Attendance Rate' },
        { href: '/reports?view=scores', label: 'Subject Averages' },
        { href: '/reports?view=activity', label: 'Recent Activity' },
      ],
    },
    {
      href: '/accounts',
      label: 'Accounts',
      children: [
        { href: '/accounts', label: 'All Accounts' },
        { href: '/accounts?view=open', label: 'Open New Account' },
      ],
    },
  ],
  teacher: [
    {
      href: '/dashboard',
      label: 'Overview',
      children: [{ href: '/dashboard', label: 'Assigned Classes' }],
    },
    {
      href: '/attendance',
      label: 'Attendance',
      children: [{ href: '/attendance', label: 'Mark Register' }],
    },
    {
      href: '/exams',
      label: 'Exams',
      children: [
        { href: '/exams', label: 'Enter & Update Scores' },
        { href: '/exams?view=create', label: 'Create Exam' },
      ],
    },
    {
      href: '/notes',
      label: 'Student notes',
      children: [
        { href: '/notes', label: 'Observations & Replies' },
        { href: '/notes?view=comments', label: 'Parent Comments' },
        { href: '/notes?view=write', label: 'Write Observation' },
      ],
    },
    ANNOUNCEMENTS_MANAGE,
  ],
  student: [
    {
      href: '/dashboard',
      label: 'Overview',
      children: [
        { href: '/dashboard', label: 'Summary' },
        { href: '/dashboard?view=subjects', label: 'Subjects & Teachers' },
        { href: '/dashboard?view=results', label: 'Recent Results' },
      ],
    },
    {
      href: '/results',
      label: 'Results',
      children: [{ href: '/results', label: 'Published Exam Results' }],
    },
    ANNOUNCEMENTS_READONLY,
  ],
  parent: [
    {
      href: '/dashboard',
      label: 'Overview',
      children: [
        { href: '/dashboard', label: 'Children Summary' },
        { href: '/dashboard?view=results', label: 'Recent Results' },
        { href: '/dashboard?view=observations', label: 'Recent Observations' },
      ],
    },
    {
      href: '/results',
      label: 'Children',
      children: [
        { href: '/results', label: 'Exam Results' },
        { href: '/results?view=notes', label: 'Teacher Observations' },
      ],
    },
    {
      href: '/notes',
      label: 'Teacher notes',
      children: [
        { href: '/notes', label: 'Observations & Replies' },
        { href: '/notes?view=comments', label: 'Your Comments' },
        { href: '/notes?view=write', label: 'Comment for Teacher' },
      ],
    },
    ANNOUNCEMENTS_READONLY,
  ],
}

export function navigationFor(role: Role): NavItem[] {
  return NAVIGATION[role]
}
