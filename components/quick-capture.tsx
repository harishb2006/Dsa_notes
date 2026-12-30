"use client"

import { useEffect, useRef, useState } from "react"
import { Plus } from "lucide-react"
import { createQuickNote } from "@/app/(vault)/topics/actions"
import { ActionForm } from "@/components/action-form"
import { TextField, TopicSelect } from "@/components/fields"
import type { Topic } from "@/lib/data"

type Draft = { content: string; topic: string; problem: string }
export function QuickCaptureForm({ topics, selected, enabled, inline, problems, problem, owner }: {
  topics: Topic[]; selected?: string; enabled: boolean; inline?: boolean;
  problems?: { id: string; title: string }[]; problem?: string; owner?: string
}) {
  const [draft, setDraft] = useState<Draft>({ content: "", topic: selected ?? "", problem: problem ?? "" })
  const draftRef = useRef(draft)
  const key = owner && `dsa-vault:${owner}:capture:${selected ?? "global"}:${problem ?? "none"}:${inline ? "inline" : "dialog"}`
  useEffect(() => {
    if (!key) return
    try {
      const value = localStorage.getItem(key)
      if (value) {
        const restored = JSON.parse(value) as Draft
        queueMicrotask(() => { draftRef.current = restored; setDraft(restored) })
      }
    } catch {}
  }, [key])

  function update(fields: Partial<Draft>) {
    const next = { ...draftRef.current, ...fields }
    draftRef.current = next
    setDraft(next)
    if (key) { try { localStorage.setItem(key, JSON.stringify(next)) } catch {} }
  }

  return <ActionForm action={createQuickNote} submit={<><Plus /> Add note</>} disabled={!enabled}
    onSuccess={(form) => {
      if (draftRef.current.content === form.get("content")) update({ content: "" })
    }}>
    <TextField label="Note" name="content" placeholder="Something worth remembering…" rows={3} required maxLength={20000}
      value={draft.content} onChange={(event) => update({ content: event.target.value })} />
    <div className={inline ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
      <TopicSelect label="Topic (optional)" topics={topics} key={draft.topic} value={draft.topic} onChange={(topic) => update({ topic })} />
      {problems && <label className="field">Problem (optional)<select name="problem_id" value={draft.problem} onChange={(event) => update({ problem: event.target.value })}>
        <option value="">No linked problem</option>{problems.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
      </select></label>}
    </div>
  </ActionForm>
}
