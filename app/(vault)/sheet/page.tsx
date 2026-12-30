import Link from "next/link"
import { ChevronRight, ExternalLink, ListChecks } from "lucide-react"
import { workspace } from "@/lib/supabase/server"
import { dayInZone, searchTerm } from "@/lib/problems"
import { getProfile, rows } from "@/lib/data"
import { originalPracticeLinks, practiceEntries, practiceGroups, practiceProgress, practiceTotal, type PracticeProblem } from "@/lib/practice"
import { ActionForm } from "@/components/action-form"
import { Button } from "@/components/ui/button"
import { Empty, PageHeading } from "@/components/workspace-ui"
import { DifficultyTag, StatusTag } from "@/components/problem-ui"
import { PracticeControls, ProgressBar, RevisionBadge, StrugglingBadge } from "@/components/practice-ui"
import { SheetNotes, SheetNotesProvider, SheetProblemEdit } from "@/components/sheet-notes"
import { NewSheetProblem } from "@/components/new-sheet-problem"
import { installPracticeSheet } from "./actions"

const filters = [
  ["all", "All problems"], ["remaining", "Remaining"], ["completed", "Completed"],
  ["struggling", "Struggling"], ["due", "Revision due"],
] as const

export default async function PracticeSheet({ searchParams }: {
  searchParams: Promise<{ q?: string; view?: string; group?: string }>
}) {
  const query = await searchParams
  const session = await workspace()
  const [progress, profile, patterns] = await Promise.all([
    practiceProgress(session), getProfile(session),
    session ? session.db.from("patterns").select("id,practice_group").not("practice_group", "is", null)
      .then(rows<{ id: string; practice_group: number }>) : [],
  ])
  const today = dayInZone(profile?.time_zone)
  const term = searchTerm(query.q)
  const view = filters.find(([key]) => key === query.view)?.[0] ?? "all"
  const byNumber = new Map<number, PracticeProblem>()
  const customByGroup = new Map<number, PracticeProblem[]>()
  let customCount = 0
  for (const problem of progress) {
    if (problem.practice_number !== null) byNumber.set(problem.practice_number, problem)
    if (problem.sheet_group !== null) {
      const group = customByGroup.get(problem.sheet_group) ?? []
      group.push(problem)
      customByGroup.set(problem.sheet_group, group)
      customCount++
    }
  }
  const byGroup = new Map(patterns.map((pattern) => [pattern.practice_group, pattern.id]))
  const solved = progress.filter((problem) => problem.status === "Solved").length
  const struggling = progress.filter((problem) => problem.struggling).length
  const due = progress.filter((problem) => problem.next_revision && problem.next_revision <= today).length
  const total = practiceTotal + customCount
  const incompleteImport = byNumber.size < practiceTotal || patterns.length < practiceGroups.length
  const selected = practiceGroups.find((group) => String(group.number) === query.group)?.number
  const search = term.toLowerCase()
  const visibleGroups = practiceGroups.map((group) => {
    const rows = [
      ...group.entries.map((entry) => {
        const problem = byNumber.get(entry.canonical)
        return {
          key: String(entry.number),
          number: entry.number,
          title: problem?.title ?? entry.title,
          sourceTitle: entry.title,
          difficulty: problem?.difficulty ?? entry.difficulty,
          url: problem?.url && problem.url !== originalPracticeLinks.get(entry.canonical) ? problem.url : entry.url,
          problem,
        }
      }),
      ...(customByGroup.get(group.number) ?? []).map((problem) => ({
        key: problem.id,
        number: null,
        title: problem.title,
        sourceTitle: problem.title,
        difficulty: problem.difficulty,
        url: problem.url,
        problem,
      })),
    ]
    return {
      ...group,
      total: rows.length,
      solved: rows.filter(({ problem }) => problem?.status === "Solved").length,
      visible: rows.filter(({ title, sourceTitle, problem }) => {
        if (![title, sourceTitle, group.name].some((name) => name.toLowerCase().includes(search))) return false
        if (view === "remaining") return problem?.status !== "Solved"
        if (view === "completed") return problem?.status === "Solved"
        if (view === "struggling") return problem?.struggling
        if (view === "due") return problem?.next_revision && problem.next_revision <= today
        return true
      }),
    }
  }).filter((group) => group.visible.length)

  return <>
    <PageHeading title="Practice Sheet" description="Track your progress, take notes, and revise by topic."
      actions={session && <NewSheetProblem groups={practiceGroups.map(({ number, name }) => ({ number, name }))} selected={selected} />} />
    {!session && <p className="panel mb-5 p-4 text-sm text-muted-foreground">Connect Supabase to save your progress and notes.</p>}
    {session && incompleteImport && <section className="panel mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
      <div><h2>{byNumber.size ? "Restore missing sheet items" : "Add the sheet to your workspace"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Matching problems keep your existing progress and notes.</p></div>
      <ActionForm action={installPracticeSheet} submit={byNumber.size ? "Restore items" : "Set up practice sheet"} compact />
    </section>}
    <section className="panel mb-5 grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <p className="text-sm font-semibold">Sheet progress</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{solved} <span className="text-base font-medium text-muted-foreground">/ {total} completed</span></p>
        <div className="mt-3"><ProgressBar solved={solved} total={total} label="Practice sheet progress" /></div>
        <p className="mt-2 text-xs text-muted-foreground">{practiceEntries.length + customCount} rows across {practiceGroups.length} groups. Repeated problems share progress.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="practice-badge review-struggle">{struggling} struggling</span>
        <span className="practice-badge review-due">{due} revision due</span>
      </div>
    </section>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Sheet filters" className="flex flex-wrap gap-2">
        {filters.map(([key, label]) => <Button key={key} asChild variant={key === view ? "default" : "outline"} size="sm">
          <Link aria-current={key === view ? "page" : undefined} href={`/sheet?${new URLSearchParams({ view: key, ...(term ? { q: term } : {}) })}`}>{label}</Link>
        </Button>)}
      </nav>
      <form action="/sheet" role="search" className="flex w-full gap-2 sm:w-auto">
        <input type="hidden" name="view" value={view} />
        <input aria-label="Find practice problem" type="search" id="sheet-search" name="q" placeholder="Find a problem" defaultValue={term} maxLength={120} />
        <Button type="submit" variant="outline">Search</Button>
      </form>
    </div>
    <SheetNotesProvider><div className="grid gap-2.5">
      {visibleGroups.map((group) => {
        const pattern = byGroup.get(group.number)
        return <details className="panel practice-group" key={group.number} id={`group-${group.number}`}
          open={query.group === String(group.number) || !!term || view !== "all" || undefined}>
          <summary>
            <ChevronRight className="practice-chevron shrink-0 text-muted-foreground" size={17} />
            <h2>{group.name}</h2>
            <span className="practice-group-count tabular-nums">{group.solved}/{group.total}</span>
            <div className="practice-group-progress"><ProgressBar label={`${group.name} progress`} solved={group.solved} total={group.total} /></div>
          </summary>
          {pattern && <div className="border-t px-3 py-2"><SheetNotes kind="topic" id={pattern} title={group.name} /></div>}
          <ol className="divide-y border-t">
            {group.visible.map(({ key, number, title, difficulty, url, problem }) => {
              const done = problem?.status === "Solved"
              return <li key={key} id={number === null ? `problem-${key}` : undefined} className={`practice-row${problem?.struggling ? " practice-row-flagged" : ""}`}>
                <span className="practice-row-number" aria-label={number === null ? "Custom problem" : `Problem ${number}`}>{number ?? "·"}</span>
                <div className="min-w-0">
                  <p className="break-words font-semibold">{title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <DifficultyTag value={difficulty} />
                    {problem?.felt_difficulty && <span className="text-xs text-muted-foreground">Felt {problem.felt_difficulty.toLowerCase()}</span>}
                    <StatusTag value={problem?.status ?? "Not Started"} />
                    {problem?.struggling && <StrugglingBadge />}
                    {problem?.next_revision && <RevisionBadge date={problem.next_revision} today={today} />}
                  </div>
                </div>
                <div className="practice-row-actions">
                  {url && <Button asChild variant="ghost" size="sm"><a aria-label={`Open ${title}`} href={url} target="_blank" rel="noreferrer"><ExternalLink /> Open</a></Button>}
                  {problem && <>
                    <SheetNotes kind="problem" id={problem.id} title={title} solved={done} />
                    <SheetProblemEdit id={problem.id} title={title} difficulty={difficulty} url={problem.url || url} />
                    <PracticeControls id={problem.id} title={title} solved={done} struggling={problem.struggling} />
                  </>}
                </div>
              </li>
            })}
          </ol>
        </details>
      })}
      {!visibleGroups.length && <div className="panel"><Empty icon={<ListChecks size={19} />} title="No matching problems" description="Try another filter or search term." /></div>}
    </div></SheetNotesProvider>
  </>
}
