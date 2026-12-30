import Link from "next/link"
import { notFound } from "next/navigation"
import { FileText, StickyNote } from "lucide-react"
import { allTopics, formatDate, rows, type Note, type QuickNote } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"
import { uuid } from "@/lib/mutations"
import { ActionForm } from "@/components/action-form"
import { Empty, PageHeading, Section } from "@/components/workspace-ui"
import { NoteForm, QuickCapture, TopicForm } from "@/components/topic-forms"
import { ProblemForm, ProblemRows } from "@/components/problem-ui"
import { problemColumns, problemOptions, type ProblemListItem } from "@/lib/problems"
import { PatternLinks } from "@/components/pattern-ui"
import type { PatternOption } from "@/lib/patterns"
import { topicOperation } from "../actions"

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const { db } = session
  const [topics, notes, quick, problems, problemChoices, solved, patternLinks] = await Promise.all([
    allTopics(session),
    db.from("notes").select("id,title,updated_at").eq("topic_id", id).order("updated_at", { ascending: false }).then(rows<Note>),
    db.from("quick_notes").select("id,content,updated_at").eq("topic_id", id).order("updated_at", { ascending: false }).then(rows<QuickNote>),
    db.from("problems").select(problemColumns, { count: "exact" }).eq("topic_id", id).order("created_at", { ascending: false }).limit(10),
    problemOptions(session),
    db.from("problems").select("id", { count: "exact", head: true }).eq("topic_id", id).eq("status", "Solved"),
    db.from("pattern_topics").select("patterns(id,name)").eq("topic_id", id).then(rows<{ patterns: PatternOption | null }>),
  ])
  const topic = topics.find((item) => item.id === id)
  if (!topic) notFound()
  if (solved.error) throw new Error("Could not load topic progress.")
  const children = topics.filter((item) => item.parent_id === id)
  const parent = topics.find((item) => item.id === topic.parent_id)

  return <>
    <PageHeading title={topic.name} description={topic.description} back={{ href: parent ? `/topics/${parent.id}` : "/topics", label: parent?.name ?? "Topics & Notes" }} actions={<>
      <TopicForm topics={topics} topic={topic} enabled /><NoteForm topics={topics} selected={id} enabled /><QuickCapture owner={session?.owner} topics={topics} selected={id} problems={problemChoices} enabled />
    </>} />
    <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid gap-5">
        <Section title="Learning notes" icon={<FileText size={17} className="text-primary" />}>
          {notes.length ? notes.map((note) => <Link className="list-row" href={`/notes/${note.id}`} key={note.id}><span>{note.title}</span><small className="text-muted-foreground">{formatDate(note.updated_at)}</small></Link>) : <Empty title="No learning notes yet" description="Start with a structured template or a blank note." />}
        </Section>
        <Section title="Quick notes" icon={<StickyNote size={17} className="text-primary" />}>
          {quick.length ? quick.map((note) => <Link className="list-row" href={`/quick-notes/${note.id}`} key={note.id}><span className="line-clamp-3 whitespace-pre-wrap break-all">{note.content}</span></Link>) : <Empty title="No quick notes yet" description="Capture an edge case, an idea, or a useful snippet." />}
        </Section>
        <Section title="Related problems" action={<ProblemForm topics={topics} topic={id} enabled />}>
          <ProblemRows problems={rows<ProblemListItem>(problems)} />
          {!!problems.count && <Link className="block border-t px-5 py-3 text-xs font-semibold text-primary" href={`/problems?topic=${id}`}>View all {problems.count} problems</Link>}
        </Section>
      </div>
      <div className="grid gap-5">
        <Section title="Topic progress"><div className="grid grid-cols-2 gap-3 p-5 text-sm text-muted-foreground"><div><b className="block text-2xl text-foreground">{notes.length}</b>Learning notes</div><div><b className="block text-2xl text-foreground">{quick.length}</b>Quick notes</div><div><b className="block text-2xl text-foreground">{solved.count ?? 0}/{problems.count ?? 0}</b>Problems solved</div></div></Section>
        <Section title="Related patterns"><PatternLinks patterns={patternLinks.flatMap(({ patterns }) => patterns ? [patterns] : [])} /></Section>
        <Section title="Subtopics" action={<TopicForm topics={topics} parent={id} enabled />}>
          {children.length ? children.map((child) => <Link className="list-row" href={`/topics/${child.id}`} key={child.id}>{child.name}</Link>) : <Empty title="No subtopics" />}
        </Section>
        <ActionForm action={topicOperation} submit="Delete topic" variant="danger" compact confirm="Delete this topic and its subtopics? Notes and other linked records will be kept.">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value="delete" />
        </ActionForm>
      </div>
    </div>
  </>
}
