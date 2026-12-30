import Link from "next/link"
import { ListTodo } from "lucide-react"
import { allTopics, getProfile, rows } from "@/lib/data"
import { patternOptions } from "@/lib/patterns"
import { workspace } from "@/lib/supabase/server"
import { dayInZone, difficulties, likeLiteral, offsetDay, pageSize, parseProblemFilters, problemColumns, statuses, type ProblemListItem } from "@/lib/problems"
import { ConnectNotice, PageHeading, Section } from "@/components/workspace-ui"
import { Field, TopicSelect } from "@/components/fields"
import { Pagination, ProblemForm, ProblemRows } from "@/components/problem-ui"
import { Button } from "@/components/ui/button"

export default async function Problems({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const input = await searchParams
  const filters = parseProblemFilters(input)
  const session = await workspace()
  const [topics, profile, patterns] = await Promise.all([allTopics(session), getProfile(session), patternOptions(session)])
  let problems: ProblemListItem[] = []
  let total = 0
  if (session) {
    const start = (filters.page - 1) * pageSize
    let query = session.db.from("problems").select(filters.pattern ? `${problemColumns},problem_patterns!inner(pattern_id)` : problemColumns, { count: "exact" })
    if (filters.pattern) query = query.eq("problem_patterns.pattern_id", filters.pattern)
    if (filters.q) query = query.ilike("title", `%${likeLiteral(filters.q)}%`)
    if (filters.topic) query = query.eq("topic_id", filters.topic)
    if (filters.difficulty) query = query.eq("difficulty", filters.difficulty)
    if (filters.status) query = query.eq("status", filters.status)
    if (filters.due) query = query.lte("next_revision", dayInZone(profile?.time_zone))
    if (filters.recent) query = query.gte("solved_date", offsetDay(dayInZone(profile?.time_zone), -6))
    query = filters.sort === "title" ? query.order("title") : filters.sort === "solved" ? query.order("solved_date", { ascending: false, nullsFirst: false })
      : filters.sort === "difficulty" ? query.order("difficulty_rank") : query.order("created_at", { ascending: false })
    const result = await query.order("id").range(start, start + pageSize - 1)
    problems = rows<ProblemListItem>(result)
    total = result.count ?? 0
  }
  const href = (page: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(input)) if (typeof value === "string" && key !== "page") query.set(key, value)
    query.set("page", String(page))
    return `/problems?${query}`
  }
  return <>
    <PageHeading title="All Problems" description="Track practice across topics and revisit your solutions." actions={<ProblemForm topics={topics} enabled={!!session} topic={filters.topic} />} />
    {!session && <ConnectNotice />}
    <Section title="Problem library" icon={<ListTodo size={17} className="text-primary" />} action={<span className="text-xs text-muted-foreground">{total} {total === 1 ? "problem" : "problems"}</span>}>
      <form className="grid gap-3 border-b p-4 sm:grid-cols-2 xl:grid-cols-4" action="/problems">
        <Field label="Search" name="q" type="search" placeholder="Problem title" defaultValue={filters.q} maxLength={120} />
        <TopicSelect topics={topics} name="topic" placeholder="All topics" value={filters.topic} />
        <label className="field">Difficulty<select name="difficulty" defaultValue={filters.difficulty}><option value="">All difficulties</option>{difficulties.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="field">Status<select name="status" defaultValue={filters.status}><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="field">Pattern<select name="pattern" defaultValue={filters.pattern}><option value="">All patterns</option>{patterns.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="field">Sort by<select name="sort" defaultValue={filters.sort}><option value="newest">Newest added</option><option value="title">Title</option><option value="solved">Recently solved</option><option value="difficulty">Difficulty</option></select></label>
        <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" name="recent" value="1" defaultChecked={filters.recent} /> Solved this week</label>
        <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" name="due" value="1" defaultChecked={filters.due} /> Revision due</label>
        <div className="flex flex-wrap items-end gap-2"><Button type="submit">Apply filters</Button><Button variant="ghost" asChild><Link href="/problems">Clear</Link></Button></div>
      </form>
      <ProblemRows problems={problems} topics={topics} detailed />
      <Pagination total={total} size={pageSize} page={filters.page} href={href} />
    </Section>
  </>
}
