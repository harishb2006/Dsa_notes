"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { authSiteOrigin } from "@/lib/supabase/auth-site"
import { supabaseConfig } from "@/lib/supabase/config"
import { localVaultConfigured } from "@/lib/supabase/local-config"

export async function signInWithGoogle(): Promise<string> {
  if (localVaultConfigured) redirect("/sheet")
  if (!supabaseConfig) return "Connect your Supabase project first."

  const origin = authSiteOrigin()
  if (!origin) return "Set NEXT_PUBLIC_SITE_URL to the app’s public HTTPS address."

  let loginUrl: string
  try {
    const db = await createClient()
    const { data, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: new URL("/auth/confirm", origin).toString() },
    })
    if (error?.code === "provider_disabled") return "Google sign-in needs to be enabled in Supabase."
    if (error || !data.url) return "Could not start Google sign-in. Please try again."
    loginUrl = data.url
  } catch {
    return "Could not reach Supabase. Please try again."
  }

  redirect(loginUrl)
}

export async function signOut() {
  if (supabaseConfig) {
    const db = await createClient()
    const { error } = await db.auth.signOut()
    if (error) throw new Error("Could not sign out. Try again.")
  }
  redirect("/login")
}
