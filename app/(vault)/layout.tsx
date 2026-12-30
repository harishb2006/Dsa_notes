import { Shell } from "@/components/shell"
import { getProfile } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"

export default async function VaultLayout({ children }: { children: React.ReactNode }) {
  const account = await workspace()
  const profile = await getProfile(account)
  return <Shell email={account?.personal ? "" : account?.email ?? ""} connected={Boolean(account)} personal={account?.personal} theme={profile?.theme} displayName={profile?.display_name}>{children}</Shell>
}
