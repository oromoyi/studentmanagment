import { redirect } from 'next/navigation'
import { SignUpForm } from '@/components/sign-up-form'
import { ThemeToggle } from '@/components/theme-toggle'
import { getCurrentUser } from '@/lib/session'

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect('/dashboard')

  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="grid w-full max-w-sm gap-6">
        <div className="grid gap-1">
          <p className="text-sm font-medium text-primary">Campus</p>
          <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
          <p className="text-sm text-muted-foreground">
            An administrator links your account to a student, teacher, or parent profile.
          </p>
        </div>
        <SignUpForm />
      </div>
    </main>
  )
}
