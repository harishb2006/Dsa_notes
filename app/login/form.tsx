"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { authenticate } from "./actions"

export function LoginForm() {
  const [message, action, pending] = useActionState(authenticate, "")
  return <form action={action} className="space-y-4">
    <label className="field">Email<input autoComplete="email" name="email" type="email" required /></label>
    <label className="field">Password<input autoComplete="current-password" name="password" type="password" minLength={8} required /></label>
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    <Button className="w-full" name="intent" value="login" disabled={pending}>{pending ? "Please wait…" : "Sign in"}</Button>
    <Button className="w-full" variant="outline" name="intent" value="signup" disabled={pending}>Create an account</Button>
  </form>
}
