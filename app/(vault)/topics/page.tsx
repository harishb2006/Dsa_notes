import Link from "next/link"
import { ArrowUpRight, BookOpen, Folder, StickyNote } from "lucide-react"
import { allTopics, rows, type Note, type QuickNote, type Topic } from "@/lib/data"
import { problemOptions } from "@/lib/problems"
import { workspace } from "@/lib/supabase/server"
import { NoteForm, QuickCapture, TopicForm, TopicMove } from "@/components/topic-forms"
import { ConnectNotice, Empty, PageHeading, Section } from "@/components/workspace-ui"

function TopicTree({ topics, parent = null, level = 0 }: { topics: Topic[]; parent?: string | null; level?: number }) {
  const siblings = topics.filter((topic) => topic.parent_id === parent)
  return siblings.map((topic, index) => <div key={topic.id}>
    <div className="list-row border-b" style={{ paddingLeft: `${16 + Math.min(level, 7) * 14}px` }}>
      <Link href={`/topics/${topic.id}`} className="flex min-w-0 gap-3 hover:text-primary">
        <span className="empty-icon size-8 shrink-0"><Folder size={16} /></span>
        <span className="min-w-0"><strong className="block break-words">{topic.name}</strong>{topic.description && <span className="line-clamp-1 text-xs text-muted-foreground">{topic.description}</span>}</span>
      </Link>
      <div className="flex shrink-0 items-center">{index > 0 && <TopicMove id={topic.id} direction="up" />}{index < siblings.length - 1 && <TopicMove id={topic.id} direction="down" />}</div>
    </div>
    <TopicTree topics={topics} parent={topic.id} level={level + 1} />
  </div>)
}

export default async function Topics() {
  const session = await workspace()
  const [topics, problems, notes, quick] = await Promise.all([
    allTopics(session),
    problemOptions(session),
    session ? session.db.from("notes").select("id,title").order("updated_at", { ascending: false }).limit(8).then(rows<Note>) : [],
    session ? session.db.from("quick_notes").select("id,content").order("updated_at", { ascending: false }).limit(8).then(rows<QuickNote>) : [],
  ])
  return <>
    <PageHeading title="Topics & Notes" description="Organize concepts, learning notes, and quick observations." actions={<>
      <NoteForm topics={topics} enabled={!!session} /><TopicForm topics={topics} enabled={!!session} />
    </>} />
    {!session && <ConnectNotice />}
    <div className="grid items-start gap-5 lg:grid-cols-[1.65fr_1fr]">
      <Section title="Topic library" icon={<BookOpen size={17} className="text-primary" />}>
        {topics.length ? <TopicTree topics={topics} /> : <Empty title="No topics yet" description="Create a topic to start organizing your study material." />}
      </Section>
      <div className="grid gap-5">
        <Section title="Recent notes" action={<Link className="text-xs font-semibold text-primary" href="/search?type=notes">Search notes <ArrowUpRight size={13} className="inline" /></Link>}>
          {notes.length ? notes.map((note) => <Link className="list-row" href={`/notes/${note.id}`} key={note.id}>{note.title}</Link>) : <Empty title="No learning notes yet" />}
        </Section>
        <Section title="Quick notes" icon={<StickyNote size={16} className="text-primary" />} action={<QuickCapture owner={session?.owner} topics={topics} problems={problems} enabled={!!session} />}>
          {quick.length ? quick.map((note) => <Link className="list-row" href={`/quick-notes/${note.id}`} key={note.id}><span className="line-clamp-2 whitespace-pre-wrap break-all">{note.content}</span></Link>) : <Empty title="No quick notes yet" />}
          <Link className="block border-t px-5 py-3 text-xs font-semibold text-primary" href="/search?type=quick">Search quick notes</Link>
        </Section>
      </div>
    </div>
  </>
}
