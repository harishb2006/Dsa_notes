import Link from "next/link"
import { CalendarClock, RotateCcw } from "lucide-react"
import { ActionForm } from "@/components/action-form"
import { Dialog } from "@/components/dialog"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/fields"
import { Empty } from "@/components/workspace-ui"
import { RevisionBadge, StrugglingBadge } from "@/components/practice-ui"
import { DifficultyTag } from "@/components/problem-ui"
import { formatDate } from "@/lib/data"
import type { Revision, RevisionProblem } from "@/lib/revisions"
import { reschedule } from "@/app/(vault)/revision/actions"

export function RevisionList({ problems, today, title = "You’re caught up", description }: { problems: RevisionProblem[]; today?: string; title?: string; description?: string }) {
  return problems.length ? <div>{problems.map((problem) => <div className="list-row flex-wrap items-center" key={problem.id}>
    <div className="min-w-0">
      <Link className="font-semibold break-words hover:text-primary" href={`/problems/${problem.id}`}>{problem.title}</Link>
      <div className="mt-1 flex flex-wrap items-center gap-2"><DifficultyTag value={problem.difficulty} />{problem.struggling && <StrugglingBadge />}{problem.next_revision && (today ? <RevisionBadge date={problem.next_revision} today={today} /> : <span className="text-xs text-muted-foreground">{formatDate(problem.next_revision)}</span>)}</div>
    </div>
    <Button asChild variant="outline" size="sm"><Link href={problem.status === "Solved" ? `/revision/${problem.id}` : `/problems/${problem.id}`}><RotateCcw /> {problem.status === "Solved" ? "Try again" : "Practice"}</Link></Button>
  </div>)}</div> : <Empty title={title} icon={<CalendarClock size={19} />} description={description} />
}

export function RevisionHistory({ revisions, titleFor }: { revisions: Revision[]; titleFor?: Record<string, string> }) {
  return revisions.length ? <div>{revisions.map((revision) => <div className="list-row items-start" key={revision.id}>
    <span>{titleFor && <Link href={`/problems/${revision.problem_id}`} className="block break-words font-semibold hover:text-primary">{titleFor[revision.problem_id] ?? "Problem"}</Link>}
      <span className={titleFor ? "text-xs text-muted-foreground" : "text-sm font-semibold"}>{revision.outcome}</span></span>
    <span className="shrink-0 text-right text-xs text-muted-foreground">{formatDate(revision.revised_on)}<br />Next {formatDate(revision.next_revision)}</span>
  </div>)}</div> : <Empty title="No revisions recorded yet" />
}

export function RevisionSchedule({ problem, today }: { problem: RevisionProblem; today: string }) {
  const scheduled = problem.next_revision && problem.next_revision >= today ? problem.next_revision : today
  return <Dialog title="Revision schedule" trigger={<Button size="sm" variant="outline">Schedule</Button>}>
    <ActionForm action={reschedule} submit="Update schedule">
      <input type="hidden" name="id" value={problem.id} />
      <Field type="date" name="date" min={today} defaultValue={scheduled} label="Next revision" />
      <label className="flex items-center gap-2"><input type="checkbox" name="pause" /> Pause scheduled revisions for this problem</label>
    </ActionForm>
  </Dialog>
}
