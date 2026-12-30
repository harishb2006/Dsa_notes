"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { signInWithGoogle } from "./actions"

export function LoginForm() {
  const [message, action, pending] = useActionState(signInWithGoogle, "")
  return <form action={action} className="space-y-4">
    <Button className="w-full" type="submit" disabled={pending}>{pending ? "Opening Google…" : "Continue with Google"}</Button>
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
  </form>
}
