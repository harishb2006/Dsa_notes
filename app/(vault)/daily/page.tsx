import type { CSSProperties } from "react"
import { CalendarDays, ExternalLink } from "lucide-react"
import { DailyImport } from "@/components/daily-import"
import { DifficultyTag, StatusTag } from "@/components/problem-ui"
import { PracticeControls, RevisionBadge, StrugglingBadge } from "@/components/practice-ui"
import { SheetNotes, SheetNotesProvider, SheetProblemEdit } from "@/components/sheet-notes"
import { Button } from "@/components/ui/button"
import { Empty, PageHeading } from "@/components/workspace-ui"
import { dailyHue } from "@/lib/daily-coding"
import { formatDate, getProfile, rows, type Session } from "@/lib/data"
import { dayInZone, type Difficulty, type ProblemStatus } from "@/lib/problems"
import { workspace } from "@/lib/supabase/server"

type DailyProblem = {
  id: string
  daily_date: string
  daily_slot: number
  title: string
  url: string
  difficulty: Difficulty | null
  status: ProblemStatus
  struggling: boolean
  next_revision: string | null
}

async function dailyProblems(session: Session | null) {
  const groups = new Map<string, DailyProblem[]>()
  if (!session) return groups
  for (let start = 0; ; start += 200) {
    const batch = rows<DailyProblem>(await session.db.from("problems")
      .select("id,daily_date,daily_slot,title,url,difficulty,status,struggling,next_revision")
      .not("daily_date", "is", null).order("daily_date", { ascending: false }).order("daily_slot")
      .range(start, start + 199))
    for (const problem of batch) {
      const group = groups.get(problem.daily_date) ?? []
      group.push(problem)
      groups.set(problem.daily_date, group)
    }
    if (batch.length < 200) return groups
  }
}

export default async function DailySheet() {
  const session = await workspace()
  const [groups, profile] = await Promise.all([dailyProblems(session), getProfile(session)])
  const today = dayInZone(profile?.time_zone)

  return <>
    <PageHeading title="Daily Coding Hours" description="Keep your Kalvium problems together by date." />
    <div className="grid gap-4">
      {session ? <DailyImport today={today} /> : <p className="panel p-4 text-sm text-muted-foreground">Connect Supabase to save daily problems.</p>}
      <SheetNotesProvider>
        {groups.size === 0 && <div className="panel"><Empty title="No daily problems yet" description="Paste your first batch to start a day." icon={<CalendarDays size={19} />} /></div>}
        <div className="grid gap-4">
          {Array.from(groups, ([date, problems]) => <section className="panel daily-group" key={date} id={`daily-${date}`}
            style={{ "--daily-hue": dailyHue(date) } as CSSProperties}>
            <header className="daily-group-header">
              <h2 className="flex items-center gap-2"><CalendarDays size={17} /><time dateTime={date}>{formatDate(date)}</time></h2>
              <span className="text-sm tabular-nums">{problems.filter(({ status }) => status === "Solved").length}/{problems.length} completed</span>
            </header>
            <ol className="divide-y">
              {problems.map((problem) => <li className="practice-row" key={problem.id}>
                <span className="practice-row-number">{problem.daily_slot}</span>
                <div className="min-w-0">
                  <p className="break-words font-semibold">{problem.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {problem.difficulty && <DifficultyTag value={problem.difficulty} />}
                    <StatusTag value={problem.status} />
                    {problem.struggling && <StrugglingBadge />}
                    {problem.next_revision && <RevisionBadge date={problem.next_revision} today={today} />}
                  </div>
                </div>
                <div className="practice-row-actions">
                  <Button asChild variant="ghost" size="sm"><a href={problem.url} aria-label={`Open ${problem.title}`} target="_blank" rel="noreferrer"><ExternalLink /> Open</a></Button>
                  <SheetNotes kind="problem" id={problem.id} title={problem.title} solved={problem.status === "Solved"} />
                  <SheetProblemEdit id={problem.id} title={problem.title} difficulty={problem.difficulty} url={problem.url} daily />
                  <PracticeControls id={problem.id} title={problem.title} solved={problem.status === "Solved"} struggling={problem.struggling} />
                </div>
              </li>)}
            </ol>
          </section>)}
        </div>
      </SheetNotesProvider>
    </div>
  </>
}
