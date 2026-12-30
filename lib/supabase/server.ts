import { createServerClient } from "@supabase/ssr"
import { cookies, headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"
import { supabaseConfig } from "./config"
import { allowsLocalRequest, localVaultConfigured } from "./local-config"
import { localWorkspace } from "./local"

export async function createClient() {
  if (!supabaseConfig) throw new Error("Connect a Supabase project to use this workspace.")
  const cookieStore = await cookies()
  return createServerClient(supabaseConfig.url, supabaseConfig.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values) cookieStore.set(name, value, options)
        } catch {
          // Proxy refreshes cookies for requests rendered by Server Components.
        }
      },
    },
  })
}

export const workspace = cache(async () => {
  if (localVaultConfigured) {
    if (!allowsLocalRequest(await headers())) notFound()
    if (!supabaseConfig) throw new Error("Connect the local Supabase project before opening the sheet.")
    return localWorkspace(supabaseConfig)
  }
  if (!supabaseConfig) return null
  const db = await createClient()
  const { data } = await db.auth.getClaims()
  if (!data?.claims.sub) redirect("/login")
  return { db, owner: data.claims.sub, email: (data.claims.email as string | undefined) ?? "", personal: false as const }
})

export async function authenticated() {
  const session = await workspace()
  if (!session) throw new Error("Connect Supabase to save changes.")
  return session
}
