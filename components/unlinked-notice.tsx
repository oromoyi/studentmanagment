import { panelClass } from '@/lib/ui'

export function UnlinkedNotice() {
  return (
    <div className={`${panelClass} grid gap-2 p-5`}>
      <h2 className="font-medium">Profile not linked yet</h2>
      <p className="text-sm text-muted-foreground text-pretty">
        Your account is signed in, but an administrator has not linked it to a profile yet. Ask the school office
        to link your account by email.
      </p>
    </div>
  )
}
