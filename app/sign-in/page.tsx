import { redirect } from 'next/navigation'
import { SignInForm } from '@/components/sign-in-form'
import { ThemeToggle } from '@/components/theme-toggle'
import { getCurrentUser } from '@/lib/session'

export default async function SignInPage() {
  if (await getCurrentUser()) redirect('/dashboard')

  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="grid w-full max-w-sm gap-6">
        <div className="grid gap-1">
          <p className="text-sm font-medium text-primary">Campus</p>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="text-sm text-muted-foreground">Use the email address linked to your school profile.</p>
        </div>
        <SignInForm />
      </div>
    </main>
  )
}
