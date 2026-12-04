import { AdminOverview } from '@/components/dashboards/admin-overview'
import { ParentOverview } from '@/components/dashboards/parent-overview'
import { StudentOverview } from '@/components/dashboards/student-overview'
import { TeacherOverview } from '@/components/dashboards/teacher-overview'
import { PageHeader } from '@/components/page-header'
import { ROLE_LABELS } from '@/lib/constants'
import { requireUser } from '@/lib/session'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  const user = await requireUser()
  const { view } = await searchParams
  const firstName = user.name.split(' ')[0]

  return (
    <div className="grid gap-8">
      <PageHeader title={`Welcome, ${firstName}`} description={`Signed in as ${ROLE_LABELS[user.role]}.`} />
      {user.role === 'admin' ? <AdminOverview user={user} /> : null}
      {user.role === 'teacher' ? <TeacherOverview user={user} /> : null}
      {user.role === 'student' ? <StudentOverview user={user} view={view} /> : null}
      {user.role === 'parent' ? <ParentOverview user={user} view={view} /> : null}
    </div>
  )
}
