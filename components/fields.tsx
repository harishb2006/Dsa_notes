import type { Topic } from "@/lib/data"

export function TopicSelect({ topics, value, name = "topic_id", label = "Topic", placeholder = "No topic", onChange }: {
  topics: Topic[]; value?: string | null; name?: string; label?: string; placeholder?: string; onChange?: (value: string) => void
}) {
  const byId = new Map(topics.map((topic) => [topic.id, topic]))
  function title(topic: Topic) {
    const parts = [topic.name]
    const seen = new Set([topic.id])
    let parent = topic.parent_id
    while (parent && !seen.has(parent)) {
      seen.add(parent)
      const item = byId.get(parent)
      if (!item) break
      parts.unshift(item.name)
      parent = item.parent_id
    }
    return parts.join(" / ")
  }
  return <label className="field">{label}<select name={name} defaultValue={value ?? ""} onChange={onChange ? (event) => onChange(event.target.value) : undefined}>
    <option value="">{placeholder}</option>
    {topics.map((topic) => <option key={topic.id} value={topic.id}>{title(topic)}</option>)}
  </select></label>
}

export function Field({ label, ...input }: React.ComponentProps<"input"> & { label: string }) {
  return <label className="field">{label}<input {...input} /></label>
}

export function TextField({ label, ...input }: React.ComponentProps<"textarea"> & { label: string }) {
  return <label className="field">{label}<textarea rows={3} {...input} /></label>
}
