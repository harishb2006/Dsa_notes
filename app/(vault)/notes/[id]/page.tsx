import { notFound } from "next/navigation"
import { workspace } from "@/lib/supabase/server"
import { allTopics, getProfile, record, type Note } from "@/lib/data"
import { uuid } from "@/lib/mutations"
import { PageHeading } from "@/components/workspace-ui"
import { NoteEditor } from "@/components/note-editor"
import { ActionForm } from "@/components/action-form"
import { deleteNote } from "../../topics/actions"

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await workspace()
  if (!session || !uuid.safeParse(id).success) notFound()
  const [note, topics, profile] = await Promise.all([
    session.db.from("notes").select().eq("id", id).maybeSingle().then(record<Note>),
    allTopics(session), getProfile(session),
  ])
  if (!note) notFound()
  const topic = topics.find((item) => item.id === note.topic_id)
  return <>
    <PageHeading title="Learning note" back={{ href: topic ? `/topics/${topic.id}` : "/topics", label: topic?.name ?? "Topics & Notes" }} actions={
      <ActionForm action={deleteNote} submit="Delete note" variant="danger" compact confirm="Permanently delete this note?">
        <input type="hidden" name="id" value={id} /><input type="hidden" name="target" value="notes" />
      </ActionForm>
    } />
    <NoteEditor key={id} note={note} topics={topics} owner={session.owner} language={profile?.default_language ?? "python"} />
  </>
}
