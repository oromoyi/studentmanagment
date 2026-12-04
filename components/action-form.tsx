'use client'

import { useActionState, useEffect, useRef } from 'react'
import type { ActionResult } from '@/lib/action-result'
import { Button } from '@/components/ui/button'

type ActionFormProps = {
  action: (previous: ActionResult, formData: FormData) => Promise<ActionResult>
  submitLabel: string
  children: React.ReactNode
  resetOnSuccess?: boolean
  className?: string
}

const INITIAL_STATE: ActionResult = { ok: false, message: '' }

export function ActionForm({
  action,
  submitLabel,
  children,
  resetOnSuccess = true,
  className = 'grid gap-4',
}: ActionFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE)

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset()
  }, [state, resetOnSuccess])

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Saving...' : submitLabel}
        </Button>
        {state.message ? (
          <p
            role="status"
            aria-live="polite"
            className={state.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}
          >
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
