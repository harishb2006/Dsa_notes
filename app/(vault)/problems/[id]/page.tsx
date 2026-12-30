import Link from "next/link"
import { notFound } from "next/navigation"
import { ExternalLink, FileText } from "lucide-react"
import { allTopics, formatDate, getProfile, record, rows, type Note, type QuickNote } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"
import { uuid } from "@/lib/mutations"
import { dayInZone, difficulties, type Problem } from "@/lib/problems"
import type { Revision, RevisionProblem } from "@/lib/revisions"
import { RevisionHistory, RevisionSchedule } from "@/components/revision-ui"
import { ActionForm } from "@/components/action-form"
import { Empty, PageHeading, Section } from "@/components/workspace-ui"
import { DifficultyTag, ProblemForm, StatusTag } from "@/components/problem-ui"
import { PatternLinks, ProblemPatternsForm } from "@/components/pattern-ui"
import { patternOptions } from "@/lib/patterns"
import { QuickCapture } from "@/components/topic-forms"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/fields"
import { PracticeControls, StrugglingBadge } from "@/components/practice-ui"
import { practiceGroups } from "@/lib/practice"
import { deleteProblem, linkNote, saveProblemNotes } from "../actions"

export default async function ProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const { db } = session
  const [problem, topics, links, notes, quick, patterns, patternLinks, history, profile] = await Promise.all([
    db.from("problems").select().eq("id", id).maybeSingle().then(record<Problem & RevisionProblem>),
    allTopics(session),
    db.from("note_problem_links").select("note_id").eq("problem_id", id).then(rows<{ note_id: string }>),
    db.from("notes").select("id,title").order("title").then(rows<Note>),
    db.from("quick_notes").select("id,content").eq("problem_id", id).order("updated_at", { ascending: false }).then(rows<QuickNote>),
    patternOptions(session),
    db.from("problem_patterns").select("pattern_id").eq("problem_id", id).then(rows<{ pattern_id: string }>),
    db.from("revisions").select().eq("problem_id", id).order("created_at", { ascending: false }).limit(30).then(rows<Revision>),
    getProfile(session),
  ])
  if (!problem) notFound()
  const topic = topics.find((item) => item.id === problem.topic_id)
  const linked = new Set(links.map((link) => link.note_id))
  const selected = patternLinks.map((link) => link.pattern_id)
  const available = notes.filter((note) => !linked.has(note.id))
  const practiceGroup = practiceGroups.find((group) => group.entries.some(({ canonical }) => canonical === problem.practice_number))
  return <>
    <PageHeading title={problem.title} back={practiceGroup ? { href: `/sheet?group=${practiceGroup.number}#group-${practiceGroup.number}`, label: "Practice Sheet" } : { href: "/problems", label: "All Problems" }} actions={<>
      {problem.url && <Button variant="outline" asChild><a href={problem.url} target="_blank" rel="noreferrer"><ExternalLink /> Open problem</a></Button>}
      <ProblemForm topics={topics} problem={problem} enabled />
    </>} />
    <div className="mb-5 flex flex-wrap items-center gap-3"><DifficultyTag value={problem.difficulty} /><StatusTag value={problem.status} />
      {topic && <Link className="text-sm text-primary hover:underline" href={`/topics/${topic.id}`}>{topic.name}</Link>}
      {problem.solved_date && <span className="text-xs text-muted-foreground">Solved {formatDate(problem.solved_date)}</span>}
      {problem.struggling && <StrugglingBadge />}
      <PracticeControls id={id} title={problem.title} solved={problem.status === "Solved"} struggling={problem.struggling} showLabels />
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid gap-5">
        <div id="problem-notes" className="scroll-mt-5">
          <Section title="Problem notes" icon={<FileText size={16} className="text-primary" />}>
            <div className="p-5">
              <ActionForm action={saveProblemNotes} submit="Save problem notes">
                <input type="hidden" name="id" value={id} />
                <TextField label="Personal notes" name="personal_notes" maxLength={10000} defaultValue={problem.personal_notes} placeholder="What worked? What should you remember?" />
                <TextField label="Struggle points" name="mistakes" maxLength={10000} defaultValue={problem.mistakes} placeholder="Where did you get stuck?" />
                <label className="field max-w-xs">Felt difficulty<select name="felt_difficulty" defaultValue={problem.felt_difficulty ?? ""}>
                  <option value="">Unrated</option>{difficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
                </select></label>
              </ActionForm>
            </div>
          </Section>
        </div>
        <Section title="Solution">
          <div className="grid min-w-0 gap-5 p-5">
            {problem.approach && <div><h3 className="mb-2">Approach</h3><p className="whitespace-pre-wrap break-words">{problem.approach}</p></div>}
            {problem.code && <div className="min-w-0"><h3 className="mb-2">Code snippet</h3><pre className="code"><code>{problem.code}</code></pre></div>}
            {(problem.time_complexity || problem.space_complexity) && <dl className="grid grid-cols-2 gap-4">
              {problem.time_complexity && <div><dt className="text-xs text-muted-foreground">Time complexity</dt><dd className="font-mono">{problem.time_complexity}</dd></div>}
              {problem.space_complexity && <div><dt className="text-xs text-muted-foreground">Space complexity</dt><dd className="font-mono">{problem.space_complexity}</dd></div>}
            </dl>}
            {!problem.approach && !problem.code && !problem.time_complexity && !problem.space_complexity && <Empty title="No solution details yet" description="Add your approach, code, or observations when you’re ready." />}
          </div>
        </Section>
        <Section title="Revision history" action={problem.status === "Solved" ? <RevisionSchedule problem={problem} today={dayInZone(profile?.time_zone)} /> : undefined}>
          {problem.status === "Solved" && <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 text-xs text-muted-foreground">
            <div>Next revision {problem.next_revision ? formatDate(problem.next_revision) : "—"}{problem.last_revised && <span className="ml-3">Last revised {formatDate(problem.last_revised, profile?.time_zone)}</span>}</div>
            <Button size="sm" variant="outline" asChild><Link href={`/revision/${id}`}>Try again</Link></Button>
          </div>}
          <RevisionHistory revisions={history} />
        </Section>
      </div>
      <div className="grid gap-5">
        <Section title="Related notes" icon={<FileText size={16} className="text-primary" />} action={<QuickCapture owner={session?.owner} topics={topics} selected={topic?.id} problems={[problem]} problem={id} enabled />}>
          {notes.filter((note) => linked.has(note.id)).map((note) => <div className="list-row items-center" key={note.id}>
            <Link className="min-w-0 break-words hover:text-primary" href={`/notes/${note.id}`}>{note.title}</Link>
            <ActionForm action={linkNote} compact submit="Unlink" variant="ghost"><input type="hidden" name="note_id" value={note.id} /><input type="hidden" name="problem_id" value={id} /><input type="hidden" name="operation" value="remove" /></ActionForm>
          </div>)}
          {quick.map((note) => <Link className="list-row" href={`/quick-notes/${note.id}`} key={note.id}><span className="line-clamp-2 break-all">{note.content}</span></Link>)}
          {!links.length && !quick.length && <Empty title="No linked notes yet" />}
          {!!available.length && <div className="border-t p-4"><ActionForm action={linkNote} submit="Link note" compact variant="outline" className="grid gap-2"><input type="hidden" name="problem_id" value={id} />
            <label className="field">Learning note<select name="note_id" required defaultValue=""><option value="" disabled>Choose a note</option>{available.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}</select></label>
          </ActionForm></div>}
        </Section>
        <Section title="Related patterns" action={<ProblemPatternsForm problem={id} patterns={patterns} selected={selected} />}><PatternLinks patterns={patterns.filter((pattern) => selected.includes(pattern.id))} /></Section>
        <ActionForm action={deleteProblem} compact submit="Delete problem" variant="danger" confirm="Permanently delete this problem and its revision history?">
          <input type="hidden" name="id" value={id} />
        </ActionForm>
      </div>
    </div>
  </>
}
