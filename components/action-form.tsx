"use client"

import { useRef, useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import type { ActionResult } from "@/lib/mutations"

export type FormAction = (previous: ActionResult, form: FormData) => Promise<ActionResult>

export function ActionForm({ action, children, submit, confirm, compact, variant = "default", className = "", disabled = false, buttonTitle, onSuccess }: {
  action: FormAction; children?: React.ReactNode; submit: React.ReactNode; confirm?: string;
  compact?: boolean; variant?: "default" | "outline" | "ghost" | "danger"; className?: string; disabled?: boolean; buttonTitle?: string; onSuccess?: (form: FormData) => void
}) {
  const [state, setState] = useState<ActionResult>({})
  const [pending, start] = useTransition()
  const lock = useRef(false)

  return <form className={className || (compact ? "inline-grid gap-1" : "space-y-4")} onSubmit={(event) => {
    event.preventDefault()
    if (disabled || lock.current || (confirm && !window.confirm(confirm))) return
    const form = new FormData(event.currentTarget)
    lock.current = true
    start(async () => {
      try {
        const next = await action(state, form)
        if (next) {
          setState(next)
          if (!next.error) onSuccess?.(form)
        }
      } catch (error) {
        if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) return
        setState({ error: "Could not reach the workspace. Try again." })
      } finally { lock.current = false }
    })
  }}>
    {children}
    <Button title={buttonTitle} variant={variant} size={compact ? "sm" : "default"} disabled={pending || disabled} type="submit">{pending ? "Working…" : submit}</Button>
    {(state.error || state.success) && <p role="status" className={state.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{state.error || state.success}</p>}
  </form>
}
