import { Download, LogOut } from "lucide-react"
import { workspace } from "@/lib/supabase/server"
import { getProfile } from "@/lib/data"
import { ActionForm } from "@/components/action-form"
import { Field } from "@/components/fields"
import { PageHeading, Section } from "@/components/workspace-ui"
import { ThemePreference } from "@/components/theme"
import { Button } from "@/components/ui/button"
import { signOut } from "@/app/login/actions"
import { updatePreferences } from "./actions"

export default async function Settings() {
  const session = await workspace()
  const profile = await getProfile(session)
  return <>
    <PageHeading title="Settings" description="Manage your profile, revision schedule, and exports." />
    <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
      {session && profile ? <Section title="Workspace preferences"><div className="p-5">
        <ActionForm action={updatePreferences} submit="Save preferences">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" name="display_name" maxLength={100} defaultValue={profile.display_name} />
            <Field label="Email" type="email" value={session.email} readOnly />
            <label className="field">Theme<select name="theme" defaultValue={profile.theme}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <label className="field">Default coding language<select name="default_language" defaultValue={profile.default_language}>
              {Array.from(new Set([profile.default_language, "python", "javascript", "typescript", "java", "cpp", "c", "csharp", "go", "rust", "sql", "bash", "plaintext"])).map((language) => <option key={language}>{language}</option>)}
            </select></label>
            <Field label="Time zone" name="time_zone" maxLength={80} required defaultValue={profile.time_zone} placeholder="Asia/Kolkata" />
          </div>
          <div id="revision" className="grid scroll-mt-5 gap-2 border-t pt-4">
            <h3>Revision intervals</h3>
            <Field label="Days between reviews" name="revision_intervals" required defaultValue={profile.revision_intervals.join(", ")} />
            <p className="text-xs text-muted-foreground">Enter increasing values separated by commas. New reviews use the updated intervals.</p>
          </div>
        </ActionForm>
      </div></Section> : <Section title="Connect Supabase">
        <div className="grid gap-3 p-5">
          <p className="text-sm text-muted-foreground">Copy the project URL and publishable key into <code>.env.local</code>, apply the migrations in <code>supabase/migrations</code>, then restart the app. The README has the local and hosted setup steps.</p>
          <ThemePreference />
        </div>
      </Section>}
      <div className="grid gap-5">
        <Section title="Data export"><div className="flex flex-wrap gap-2 p-5">
          {session ? <><Button variant="outline" asChild><a download href="/api/export/problems"><Download /> Problems CSV</a></Button><Button variant="outline" asChild><a download href="/api/export/notes"><Download /> Notes JSON</a></Button></>
            : <p className="text-sm text-muted-foreground">Connect Supabase to download your records.</p>}
        </div></Section>
        {session && <Section title="Account"><form action={signOut} className="p-5"><Button variant="outline" type="submit"><LogOut /> Sign out</Button></form></Section>}
      </div>
    </div>
  </>
}
