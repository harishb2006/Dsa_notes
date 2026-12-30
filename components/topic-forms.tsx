import { ArrowDown, ArrowUp, FilePlus2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ActionForm } from "@/components/action-form"
import { Dialog } from "@/components/dialog"
import { Field, TextField, TopicSelect } from "@/components/fields"
import { QuickCaptureForm } from "@/components/quick-capture"
import type { Topic } from "@/lib/data"
import { createNote, saveTopic, topicOperation } from "@/app/(vault)/topics/actions"

export function TopicForm({ topics, topic, parent, enabled }: { topics: Topic[]; topic?: Topic; parent?: string; enabled: boolean }) {
  function isDescendant(item: Topic) {
    for (let id = item.parent_id; id; id = topics.find((entry) => entry.id === id)?.parent_id ?? null) {
      if (id === topic?.id) return true
    }
    return false
  }
  const label = topic ? "Edit topic" : parent ? "Add subtopic" : "New topic"
  return <Dialog title={label} trigger={<Button variant={topic || parent ? "outline" : "default"}>{!topic && <Plus />}{label}</Button>}>
    <ActionForm action={saveTopic} submit="Save topic" disabled={!enabled}>
      <input type="hidden" name="id" value={topic?.id ?? ""} />
      <Field label="Name" name="name" maxLength={120} required defaultValue={topic?.name} autoFocus />
      <TextField label="Description" name="description" maxLength={8000} defaultValue={topic?.description} />
      <TopicSelect label="Parent topic" name="parent_id" placeholder="Top-level topic" topics={topics.filter((item) => item.id !== topic?.id && !isDescendant(item))} value={topic?.parent_id ?? parent} />
      <label className="flex items-center gap-2"><input type="checkbox" name="learning" defaultChecked={topic?.learning} /> Current learning topic</label>
    </ActionForm>
  </Dialog>
}

export function TopicMove({ id, direction }: { id: string; direction: "up" | "down" }) {
  const Icon = direction === "up" ? ArrowUp : ArrowDown
  return <ActionForm action={topicOperation} compact variant="ghost" submit={<><Icon /><span className="sr-only">Move {direction}</span></>}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="operation" value={direction} />
  </ActionForm>
}

export function NoteForm({ topics, selected, enabled }: { topics: Topic[]; selected?: string; enabled: boolean }) {
  return <Dialog title="New learning note" trigger={<Button variant="outline"><FilePlus2 /> New note</Button>}>
    <ActionForm action={createNote} submit="Create note" disabled={!enabled}>
      <TopicSelect topics={topics} value={selected} />
      <label className="field">Writing style<select name="style"><option value="free">Free-form</option><option value="structured">Structured DSA template</option></select></label>
    </ActionForm>
  </Dialog>
}

export function QuickCapture(props: {
  topics: Topic[]; selected?: string; enabled: boolean; inline?: boolean; owner?: string;
  problems?: { id: string; title: string }[]; problem?: string
}) {
  const form = <QuickCaptureForm {...props} />
  return props.inline ? form : <Dialog title="Quick note" trigger={<Button><Plus /> Quick note</Button>}>{form}</Dialog>
}
