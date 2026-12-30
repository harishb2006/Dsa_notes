import { notFound } from "next/navigation"
import { workspace } from "@/lib/supabase/server"
import { allTopics, formatDate, record, type QuickNote } from "@/lib/data"
import { problemOptions } from "@/lib/problems"
import { uuid } from "@/lib/mutations"
import { PageHeading } from "@/components/workspace-ui"
import { QuickEditor } from "@/components/note-editor"
import { ActionForm } from "@/components/action-form"
import { deleteNote } from "../../topics/actions"

export default async function QuickNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const [note, topics, problems] = await Promise.all([
    session.db.from("quick_notes").select().eq("id", id).maybeSingle().then(record<QuickNote>),
    allTopics(session), problemOptions(session),
  ])
  if (!note) notFound()
  const topic = topics.find((item) => item.id === note.topic_id)
  return <>
    <PageHeading title="Quick note" description={`Captured ${formatDate(note.created_at)}`} back={{ href: topic ? `/topics/${topic.id}` : "/topics", label: topic?.name ?? "Topics & Notes" }} actions={<>
      <ActionForm action={deleteNote} submit="Delete" variant="danger" compact confirm="Permanently delete this quick note?">
        <input type="hidden" name="id" value={id} /><input type="hidden" name="target" value="quick_notes" />
      </ActionForm>
    </>} />
    <QuickEditor key={id} note={note} topics={topics} owner={session.owner} problems={problems} />
  </>
}
