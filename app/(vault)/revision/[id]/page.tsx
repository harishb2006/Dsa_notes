import { notFound } from "next/navigation"
import { ExternalLink } from "lucide-react"
import { record } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"
import { uuid } from "@/lib/mutations"
import { problemColumns, type ProblemListItem } from "@/lib/problems"
import { outcomes } from "@/lib/revisions"
import { ActionForm } from "@/components/action-form"
import { Button } from "@/components/ui/button"
import { DifficultyTag } from "@/components/problem-ui"
import { PageHeading, Section } from "@/components/workspace-ui"
import { TryAgain } from "@/components/try-again"
import { recordRevision } from "../actions"

export default async function RevisionAttempt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const problem = record<ProblemListItem>(await session.db.from("problems").select(problemColumns).eq("id", id).eq("status", "Solved").maybeSingle())
  if (!problem) notFound()
  return <>
    <PageHeading title={problem.title} description="Try Again" back={{ href: "/revision", label: "Revision" }} actions={
      problem.url && <Button variant="outline" asChild><a href={problem.url} target="_blank" rel="noreferrer"><ExternalLink /> Open problem</a></Button>
    } />
    <div className="mb-4"><DifficultyTag value={problem.difficulty} /></div>
    <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
      <TryAgain id={id} />
      <Section title="Record outcome"><div className="p-5">
        <ActionForm action={recordRevision} submit="Finish revision">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="attempt" value={crypto.randomUUID()} />
          <fieldset className="grid gap-3"><legend className="mb-3 text-sm font-semibold">How did it go?</legend>
            {outcomes.map((outcome) => <label className="flex items-center gap-2" key={outcome}><input type="radio" name="outcome" value={outcome} required />{outcome}</label>)}
          </fieldset>
        </ActionForm>
      </div></Section>
    </div>
  </>
}
