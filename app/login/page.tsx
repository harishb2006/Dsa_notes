import Link from "next/link"
import { Braces } from "lucide-react"
import { LoginForm } from "./form"
import { supabaseConfig } from "@/lib/supabase/config"

export default async function Login({ searchParams }: { searchParams: Promise<{ confirmation?: string }> }) {
  const { confirmation } = await searchParams
  return <main className="grid min-h-svh place-items-center p-5">
    <section className="panel w-full max-w-md p-8">
      <Link href="/" className="brand"><span><Braces /></span>DSA Vault</Link>
      <h1 className="mt-8 text-2xl font-bold">Welcome to your vault</h1>
      <p className="my-4 text-sm text-muted-foreground">Sign in to access your personal DSA workspace.</p>
      {confirmation === "failed" && <p role="alert" className="mb-4 text-sm text-destructive">This confirmation link has expired or was already used.</p>}
      {supabaseConfig ? <LoginForm /> : <p className="text-sm text-muted-foreground">Connect Supabase to enable sign-in.</p>}
    </section>
  </main>
}
