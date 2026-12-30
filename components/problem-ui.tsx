import Link from "next/link"
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Circle, Code2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ActionForm } from "@/components/action-form"
import { Dialog } from "@/components/dialog"
import { Field, TextField, TopicSelect } from "@/components/fields"
import { Empty } from "@/components/workspace-ui"
import { saveProblem } from "@/app/(vault)/problems/actions"
import { formatDate, type Topic } from "@/lib/data"
import { difficulties, statuses, type Difficulty, type Problem, type ProblemListItem, type ProblemStatus } from "@/lib/problems"
import { cn } from "@/lib/utils"

export function DifficultyTag({ value }: { value: Difficulty }) {
  return <span className={cn("difficulty", value.toLowerCase())}>{value}</span>
}

export function StatusTag({ value }: { value: ProblemStatus }) {
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground", value === "Solved" && "solved-text")}>
    {value === "Solved" ? <Check size={13} /> : <Circle size={10} />}{value}
  </span>
}

export function ProblemForm({ topics, enabled, topic, problem, variant = "default" }: { topics: Topic[]; enabled: boolean; topic?: string; problem?: Problem; variant?: "outline" | "default" }) {
  return <Dialog title={problem ? "Edit problem" : "Add problem"} trigger={<Button variant={problem ? "outline" : variant}>{!problem && <Plus />}{problem ? "Edit problem" : "Add problem"}</Button>}>
    <ActionForm action={saveProblem} submit={problem ? "Save problem" : "Add problem"} disabled={!enabled}>
      <input type="hidden" name="id" value={problem?.id ?? ""} />
      <Field label="Title" name="title" required maxLength={160} defaultValue={problem?.title} autoFocus />
      <Field label="Problem URL (optional)" name="url" type="url" maxLength={2048} defaultValue={problem?.url} placeholder="https://…" />
      <TopicSelect topics={topics} value={problem?.topic_id ?? topic} />
      <div className="grid grid-cols-2 gap-3">
        <label className="field">Difficulty<select name="difficulty" defaultValue={problem?.difficulty ?? "Medium"}>{difficulties.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="field">Status<select name="status" defaultValue={problem?.status ?? "Not Started"}>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>
      </div>
      <details open={!!problem}>
        <summary className="cursor-pointer font-semibold text-primary">Solution details</summary>
        <div className="mt-3 grid gap-3">
          <Field label="Solved date" name="solved_date" type="date" defaultValue={problem?.solved_date ?? undefined} />
          <TextField label="Approach" name="approach" maxLength={30000} defaultValue={problem?.approach} />
          <TextField label="Code snippet" name="code" rows={5} className="font-mono" maxLength={30000} defaultValue={problem?.code} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Time complexity" name="time_complexity" maxLength={200} defaultValue={problem?.time_complexity} />
            <Field label="Space complexity" name="space_complexity" maxLength={200} defaultValue={problem?.space_complexity} />
          </div>
          {!problem && <>
            <TextField label="Struggle points" name="mistakes" maxLength={10000} />
            <TextField label="Personal notes" name="personal_notes" maxLength={10000} />
          </>}
        </div>
      </details>
    </ActionForm>
  </Dialog>
}

export function ProblemRows({ problems, topics = [], detailed = false }: { problems: ProblemListItem[]; topics?: Topic[]; detailed?: boolean }) {
  if (!problems.length) return <Empty icon={<Code2 size={19} />} title="No problems found" description={detailed ? "Add a problem or adjust the filters." : undefined} />
  if (!detailed) return <div>{problems.map((problem) => <Link key={problem.id} href={`/problems/${problem.id}`} className="list-row items-center">
    <span className="min-w-0 break-words font-semibold">{problem.title}</span><DifficultyTag value={problem.difficulty} />
  </Link>)}</div>
  const names = new Map(topics.map(({ id, name }) => [id, name]))
  return <div className="overflow-x-auto"><table className="problem-table">
    <thead><tr><th>Problem</th><th>Difficulty</th><th>Status</th><th>Solved date</th><th><span className="sr-only">Open</span></th></tr></thead>
    <tbody>{problems.map((problem) => <tr key={problem.id}>
      <td><Link href={`/problems/${problem.id}`} className="font-semibold hover:text-primary">{problem.title}</Link><p className="mt-1 text-xs text-muted-foreground">{problem.topic_id ? names.get(problem.topic_id) ?? "Unassigned" : "Unassigned"}</p></td>
      <td><DifficultyTag value={problem.difficulty} /></td><td><StatusTag value={problem.status} /></td>
      <td className="whitespace-nowrap text-xs text-muted-foreground">{problem.solved_date ? formatDate(problem.solved_date) : "—"}</td>
      <td><Link aria-label={`Open ${problem.title}`} href={`/problems/${problem.id}`} className="inline-block text-muted-foreground hover:text-primary"><ArrowUpRight size={16} /></Link></td>
    </tr>)}</tbody>
  </table></div>
}

export function Pagination({ page, total, size, href }: { page: number; total: number; size: number; href: (page: number) => string }) {
  if (total <= size && page === 1) return null
  return <nav aria-label="Page navigation" className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
    <span>Page {page} of {Math.max(1, Math.ceil(total / size))}</span>
    <div className="flex gap-2">
      {page > 1 && <Button size="sm" variant="outline" asChild><Link href={href(page - 1)}><ChevronLeft /> Previous</Link></Button>}
      {page * size < total && <Button size="sm" variant="outline" asChild><Link href={href(page + 1)}>Next <ChevronRight /></Link></Button>}
    </div>
  </nav>
}
