import Link from "next/link"
import { ArrowUpRight, Box } from "lucide-react"
import { allTopics, rows } from "@/lib/data"
import { workspace } from "@/lib/supabase/server"
import type { Pattern } from "@/lib/patterns"
import { ConnectNotice, Empty, PageHeading } from "@/components/workspace-ui"
import { PatternForm } from "@/components/pattern-ui"

export default async function Patterns() {
  const session = await workspace()
  const [topics, patterns] = await Promise.all([
    allTopics(session),
    session ? session.db.from("patterns").select("id,name,explanation,clues").order("name").then(rows<Pattern>) : [],
  ])
  return <>
    <PageHeading title="Patterns" description="Recognize common problem structures and reuse proven approaches." actions={<PatternForm topics={topics} enabled={!!session} />} />
    {!session && <ConnectNotice />}
    {patterns.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{patterns.map((pattern) => <Link href={`/patterns/${pattern.id}`} className="panel group grid content-start gap-3 p-5 hover:border-primary/40" key={pattern.id}>
      <span className="flex items-center justify-between"><span className="empty-icon text-primary"><Box size={19} /></span><ArrowUpRight size={17} className="text-muted-foreground group-hover:text-primary" /></span>
      <h2>{pattern.name}</h2><p className="line-clamp-3 text-sm text-muted-foreground">{pattern.explanation || pattern.clues}</p>
    </Link>)}</div> : <div className="panel"><Empty title="No patterns yet" description="Save a reusable approach, recognition clues, and a Python template." icon={<Box size={19} />} /></div>}
  </>
}
