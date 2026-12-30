import Link from "next/link"
import { ArrowUpRight, Box, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ActionForm } from "@/components/action-form"
import { Dialog } from "@/components/dialog"
import { Field, TextField } from "@/components/fields"
import { Empty } from "@/components/workspace-ui"
import { patternFields, type Pattern, type PatternOption } from "@/lib/patterns"
import { savePattern, updateProblemPatterns } from "@/app/(vault)/patterns/actions"

function CheckList({ name, options, selected, label }: { name: string; options: PatternOption[]; selected: string[]; label: string }) {
  return <fieldset>
    <legend className="mb-2 text-sm font-semibold">{label}</legend>
    {options.length ? <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-lg border bg-background p-3 sm:grid-cols-2">
      {options.map((item) => <label key={item.id} className="flex items-start gap-2 break-words text-sm"><input className="mt-1" type="checkbox" name={name} value={item.id} defaultChecked={selected.includes(item.id)} />{item.name}</label>)}
    </div> : <p className="text-xs text-muted-foreground">No items available.</p>}
  </fieldset>
}

export function PatternForm({ topics, pattern, associated = [], enabled }: {
  topics: PatternOption[]; pattern?: Pattern; associated?: string[]; enabled: boolean
}) {
  return <Dialog title={pattern ? "Edit pattern" : "New pattern"} trigger={<Button variant={pattern ? "outline" : "default"}>{!pattern && <Plus />}{pattern ? "Edit pattern" : "New pattern"}</Button>}>
    <ActionForm action={savePattern} submit="Save pattern" disabled={!enabled}>
      <input type="hidden" name="id" value={pattern?.id ?? ""} />
      <Field label="Name" required name="name" maxLength={120} defaultValue={pattern?.name} />
      {patternFields.map(([key, label]) => <TextField key={key} label={label} name={key} rows={key === "python_template" ? 6 : 2}
        maxLength={key === "python_template" ? 25000 : 10000} className={key === "python_template" ? "font-mono" : undefined} defaultValue={pattern?.[key]} />)}
      <CheckList name="topic_ids" label="Related topics" options={topics} selected={associated} />
    </ActionForm>
  </Dialog>
}

export function ProblemPatternsForm({ problem, patterns, selected }: { problem: string; patterns: PatternOption[]; selected: string[] }) {
  return <Dialog title="Related patterns" trigger={<Button variant="outline" size="sm">Manage</Button>}>
    <ActionForm action={updateProblemPatterns} submit="Save links">
      <input type="hidden" name="problem_id" value={problem} />
      <CheckList name="pattern_ids" label="Patterns" options={patterns} selected={selected} />
    </ActionForm>
  </Dialog>
}

export function PatternLinks({ patterns }: { patterns: PatternOption[] }) {
  return patterns.length ? <div>{patterns.map((pattern) => <Link key={pattern.id} href={`/patterns/${pattern.id}`} className="list-row items-center">
    <span className="flex items-center gap-2"><Box size={16} className="shrink-0 text-primary" />{pattern.name}</span><ArrowUpRight size={14} className="shrink-0 text-muted-foreground" />
  </Link>)}</div> : <Empty title="No linked patterns" icon={<Box size={19} />} />
}
