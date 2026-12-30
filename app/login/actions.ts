"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { supabaseConfig } from "@/lib/supabase/config"

export async function authenticate(_: string, form: FormData) {
  const parsed = z.object({ email: z.email(), password: z.string().min(8).max(128) })
    .safeParse({ email: String(form.get("email") ?? "").trim(), password: form.get("password") })
  if (!parsed.success) return "Enter a valid email and a password with at least 8 characters."
  if (!supabaseConfig) return "Connect your Supabase project first."

  const db = await createClient()
  if (form.get("intent") === "signup") {
    const site = process.env.NEXT_PUBLIC_SITE_URL
    const { data, error } = await db.auth.signUp({
      ...parsed.data,
      options: site ? { emailRedirectTo: new URL("/auth/confirm", site).toString() } : undefined,
    })
    if (error) return error.message
    if (!data.session) return "Check your email for a confirmation link, then sign in."
  } else {
    const { error } = await db.auth.signInWithPassword(parsed.data)
    if (error) return error.message
  }
  redirect("/")
}

export async function signOut() {
  if (supabaseConfig) {
    const db = await createClient()
    const { error } = await db.auth.signOut()
    if (error) throw new Error("Could not sign out. Try again.")
  }
  redirect("/login")
}
