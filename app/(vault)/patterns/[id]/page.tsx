import Link from "next/link"
import { notFound } from "next/navigation"
import { allTopics, record, rows } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"
import { uuid } from "@/lib/mutations"
import { patternFields, type Pattern } from "@/lib/patterns"
import { problemColumns, type ProblemListItem } from "@/lib/problems"
import { ActionForm } from "@/components/action-form"
import { Empty, PageHeading, Section } from "@/components/workspace-ui"
import { PatternForm } from "@/components/pattern-ui"
import { ProblemRows } from "@/components/problem-ui"
import { TextField } from "@/components/fields"
import { deletePattern, savePatternNotes } from "../actions"

export default async function PatternPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const { db } = session
  const [pattern, topics, association, problems] = await Promise.all([
    db.from("patterns").select().eq("id", id).maybeSingle().then(record<Pattern>),
    allTopics(session),
    db.from("pattern_topics").select("topic_id").eq("pattern_id", id).then(rows<{ topic_id: string }>),
    db.from("problems").select(`${problemColumns},problem_patterns!inner(pattern_id)`).eq("problem_patterns.pattern_id", id).order("created_at", { ascending: false }).limit(15).then(rows<ProblemListItem>),
  ])
  if (!pattern) notFound()
  const associated = association.map(({ topic_id }) => topic_id)
  return <>
    <PageHeading title={pattern.name} description={pattern.explanation} back={{ href: "/patterns", label: "Patterns" }} actions={<PatternForm topics={topics} pattern={pattern} associated={associated} enabled />} />
    <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
      <div className="grid min-w-0 gap-5">
      <div id="revision-notes" className="scroll-mt-5">
        <Section title="My revision notes" action={pattern.practice_group ? <Link className="text-sm font-semibold text-primary hover:underline"
          href={`/sheet?group=${pattern.practice_group}#group-${pattern.practice_group}`}>Practice problems</Link> : undefined}>
          <div className="p-5">
            <ActionForm action={savePatternNotes} submit="Save pattern notes">
              <input type="hidden" name="id" value={id} />
              <TextField label="Revision notes" name="revision_notes" defaultValue={pattern.revision_notes} maxLength={10000} />
              <TextField label="Code examples" name="revision_code" className="font-mono" rows={7} defaultValue={pattern.revision_code} maxLength={30000} />
              <TextField label="Struggle points" name="struggle_points" defaultValue={pattern.struggle_points} maxLength={10000} />
            </ActionForm>
          </div>
        </Section>
      </div>
      <Section title="Pattern reference"><div className="grid gap-5 p-5">
        {patternFields.slice(1).filter(([key]) => pattern[key]).map(([key, label]) => <div key={key} className="min-w-0">
          <h3 className="mb-2">{label}</h3>{key === "python_template" ? <pre className="code"><code>{pattern[key]}</code></pre> : <p className="whitespace-pre-wrap break-words">{pattern[key]}</p>}
        </div>)}
        {!patternFields.slice(1).some(([key]) => pattern[key]) && <Empty title="No reference details yet" />}
      </div></Section>
      </div>
      <div className="grid gap-5">
        <Section title="Related topics">{associated.length ? topics.filter((topic) => associated.includes(topic.id)).map((topic) => <Link className="list-row" key={topic.id} href={`/topics/${topic.id}`}>{topic.name}</Link>) : <Empty title="No linked topics" />}</Section>
        <Section title="Related problems"><ProblemRows problems={problems} /><Link className="block border-t px-5 py-3 text-xs font-semibold text-primary" href={`/problems?pattern=${id}`}>Open in problem tracker</Link></Section>
        <ActionForm action={deletePattern} compact variant="danger" submit="Delete pattern" confirm="Permanently delete this pattern and remove its links?"><input type="hidden" name="id" value={id} /></ActionForm>
      </div>
    </div>
  </>
}
