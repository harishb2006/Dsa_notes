import Link from "next/link"
import { redirect } from "next/navigation"
import { Braces } from "lucide-react"
import { LoginForm } from "./form"
import { supabaseConfig } from "@/lib/supabase/config"
import { createClient } from "@/lib/supabase/server"

export default async function Login({ searchParams }: { searchParams: Promise<{ confirmation?: string; google?: string }> }) {
  if (supabaseConfig) {
    const db = await createClient()
    const { data } = await db.auth.getClaims()
    if (data?.claims.sub) redirect("/sheet")
  }

  const { confirmation, google } = await searchParams
  const message = google === "canceled" ? "Google sign-in was canceled. You can try again."
    : google === "failed" ? "Could not finish Google sign-in. Please try again."
    : confirmation === "failed" ? "This confirmation link has expired or was already used."
    : ""
  return <main className="grid min-h-svh place-items-center p-5">
    <section className="panel w-full max-w-md p-8">
      <Link href="/" className="brand"><span><Braces /></span>DSA Vault</Link>
      <h1 className="mt-8 text-2xl font-bold">Welcome to your vault</h1>
      <p className="my-4 text-sm text-muted-foreground">Sign in to access your notes and practice progress.</p>
      {message && <p role="alert" className="mb-4 text-sm text-destructive">{message}</p>}
      {supabaseConfig ? <LoginForm /> : <p className="text-sm text-muted-foreground">Connect Supabase to enable sign-in.</p>}
    </section>
  </main>
}
