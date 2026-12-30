import { Check, Flag, Square } from "lucide-react"
import { ActionForm } from "@/components/action-form"
import { updateProblemPractice } from "@/app/(vault)/problems/actions"
import { formatDate } from "@/lib/data"

export function ProgressBar({ solved, total, label }: { solved: number; total: number; label: string }) {
  return <div className="practice-progress" role="progressbar" aria-label={label} aria-valuenow={solved} aria-valuemax={total}
    aria-valuetext={`${solved} of ${total} completed`}>
    <span style={{ width: `${total ? 100 * solved / total : 0}%` }} />
  </div>
}

export function PracticeControls({ id, title, solved, struggling, showLabels = false }: { id: string; title: string; solved: boolean; struggling: boolean; showLabels?: boolean }) {
  const completion = solved ? "Undo completion" : "Mark completed"
  const flag = struggling ? "Clear struggle flag" : "Flag for practice"
  return <div className="flex flex-wrap gap-1.5">
    <ActionForm action={updateProblemPractice} compact variant="outline" buttonTitle={completion} className={solved ? "practice-control complete-control" : "practice-control"} submit={
      <>{solved ? <Check /> : <Square />}<span className={showLabels ? undefined : "sr-only"}>{completion}<span className="sr-only"> · {title}</span></span></>
    }>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="change" value="complete" /><input type="hidden" name="value" value={String(!solved)} />
    </ActionForm>
    <ActionForm action={updateProblemPractice} compact variant="outline" buttonTitle={flag} className={struggling ? "practice-control struggle-control" : "practice-control"} submit={
      <><Flag /><span className={showLabels ? undefined : "sr-only"}>{flag}<span className="sr-only"> · {title}</span></span></>
    }>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="change" value="struggling" /><input type="hidden" name="value" value={String(!struggling)} />
    </ActionForm>
  </div>
}

export function RevisionBadge({ date, today }: { date: string; today: string }) {
  const overdue = date < today
  const due = date === today
  return <span className={`practice-badge ${overdue ? "review-overdue" : due ? "review-due" : "review-upcoming"}`}>
    {overdue ? "Overdue" : due ? "Due today" : `Review ${formatDate(date)}`}
  </span>
}

export function StrugglingBadge() {
  return <span className="practice-badge review-struggle"><Flag size={12} /> Struggling</span>
}
