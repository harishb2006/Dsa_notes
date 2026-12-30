import Link from "next/link"
import { CalendarClock } from "lucide-react"
import { workspace } from "@/lib/supabase/server"
import { getProfile, rows } from "@/lib/data"
import { dayInZone, pageSize, problemColumns } from "@/lib/problems"
import { revisionViews, type Revision, type RevisionProblem } from "@/lib/revisions"
import { ConnectNotice, PageHeading, Section } from "@/components/workspace-ui"
import { RevisionHistory, RevisionList } from "@/components/revision-ui"
import { Pagination } from "@/components/problem-ui"
import { cn } from "@/lib/utils"

export default async function RevisionPage({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const input = await searchParams
  const view = revisionViews.find(([key]) => key === input.view)?.[0] ?? "today"
  const page = /^\d{1,5}$/.test(input.page ?? "") ? Math.max(1, Number(input.page)) : 1
  const start = (page - 1) * pageSize
  const session = await workspace()
  const profile = await getProfile(session)
  const today = dayInZone(profile?.time_zone)
  let problems: RevisionProblem[] = []
  let revisions: Revision[] = []
  let titles: Record<string, string> = {}
  let total = 0
  if (session && view === "completed") {
    const result = await session.db.from("revisions").select("*,problems(title)", { count: "exact" })
      .order("created_at", { ascending: false }).order("id").range(start, start + pageSize - 1)
    const items = rows<Revision & { problems: { title: string } | null }>(result)
    revisions = items
    titles = Object.fromEntries(items.map((item) => [item.problem_id, item.problems?.title ?? "Problem"]))
    total = result.count ?? 0
  } else if (session) {
    const query = session.db.from("problems").select(`${problemColumns},next_revision,last_revised,struggling`, { count: "exact" })
    const filtered = view === "struggling" ? query.eq("struggling", true) : view === "overdue" ? query.lt("next_revision", today) : view === "upcoming" ? query.gt("next_revision", today) : query.eq("next_revision", today)
    const result = await filtered.order("next_revision").order("id").range(start, start + pageSize - 1)
    problems = rows<RevisionProblem>(result)
    total = result.count ?? 0
  }
  return <>
    <PageHeading title="Revision" description="Revisit solved problems and record how much you remember." actions={<Link className="text-sm font-semibold text-primary hover:underline" href="/settings#revision">Revision settings</Link>} />
    {!session && <ConnectNotice />}
    <nav aria-label="Revision views" className="mb-5 flex flex-wrap gap-2">{revisionViews.map(([key, name]) => <Link key={key} href={`/revision?view=${key}`} aria-current={key === view ? "page" : undefined} className={cn("rounded-lg border bg-card px-3 py-2 text-sm", key === view && "border-primary/40 text-primary font-semibold")}>{name}</Link>)}</nav>
    <Section title={revisionViews.find(([key]) => key === view)![1]} icon={<CalendarClock size={17} className="text-primary" />}>
      {view === "completed" ? <RevisionHistory revisions={revisions} titleFor={titles} /> : <RevisionList today={today} problems={problems} title={view === "struggling" ? "No flagged problems" : view === "upcoming" ? "No upcoming revisions" : "You’re caught up"} description={view === "struggling" ? "Flag a problem on the sheet or in its detail page to keep it here." : "Solved problems enter your revision schedule automatically."} />}
      <Pagination page={page} size={pageSize} total={total} href={(next) => `/revision?view=${view}&page=${next}`} />
    </Section>
  </>
}
