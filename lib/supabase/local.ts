import "server-only"
import { createClient } from "@supabase/supabase-js"
import { isLoopbackUrl } from "./local-config"

type LocalSession = { token: string; expiresAt: number; email: string }
let session: LocalSession | undefined
let pending: Promise<LocalSession> | undefined

async function createLocalSession(url: string, publishableKey: string, owner: string, secret: string): Promise<LocalSession> {
  const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  const admin = createClient(url, secret, { auth })
  const { data: account, error: accountError } = await admin.auth.admin.getUserById(owner)
  const email = account?.user?.email
  if (accountError || !email) throw new Error("Could not find the configured local workspace account.")

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email })
  if (linkError || link.user.id !== owner) throw new Error("Could not open the local workspace.")
  const publicClient = createClient(url, publishableKey, { auth })
  const { data, error } = await publicClient.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "email" })
  if (error || data.user?.id !== owner || !data.session?.expires_at) throw new Error("Could not open the local workspace.")
  return { token: data.session.access_token, expiresAt: data.session.expires_at * 1000, email }
}

export async function localWorkspace({ url, key }: { url: string; key: string }) {
  const owner = process.env.DSA_LOCAL_OWNER_ID
  const secret = process.env.DSA_LOCAL_SUPABASE_SECRET
  if (!owner || !secret || !isLoopbackUrl(url)) throw new Error("Personal mode requires a configured local Supabase project.")
  if (!session || session.expiresAt <= Date.now() + 60_000) {
    pending ??= createLocalSession(url, key, owner, secret).finally(() => { pending = undefined })
    session = await pending
  }
  const { token, email } = session
  return { db: createClient(url, key, { accessToken: async () => token }), owner, email, personal: true as const }
}
