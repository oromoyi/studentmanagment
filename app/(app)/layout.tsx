import { Suspense } from 'react'
import { AppNav } from '@/components/app-nav'
import { ROLE_LABELS } from '@/lib/constants'
import { navigationFor } from '@/lib/navigation'
import { requireUser } from '@/lib/session'

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser()

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Suspense fallback={<aside className="hidden w-64 shrink-0 border-r bg-card md:block" />}>
        <AppNav
          items={navigationFor(user.role)}
          userName={user.name}
          roleLabel={ROLE_LABELS[user.role]}
        />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  )
}
