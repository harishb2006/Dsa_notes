"use client"

import { useEffect, useRef, useState } from "react"
import { EditorContent, useEditor, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { TableKit } from "@tiptap/extension-table"
import Image from "@tiptap/extension-image"
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight"
import Mathematics from "@tiptap/extension-mathematics"
import { common, createLowlight } from "lowlight"
import { ArrowDown, ArrowUp, Bold, Code2, Heading1, Heading2, ImagePlus, Italic, Link2, List, ListOrdered, Redo2, Sigma, Table2, Undo2 } from "lucide-react"
import { Fragment } from "@tiptap/pm/model"
import "katex/dist/katex.min.css"
import { ActionForm } from "@/components/action-form"
import { convertQuickNote } from "@/app/(vault)/topics/actions"
import { Button } from "@/components/ui/button"
import { Field, TextField, TopicSelect } from "@/components/fields"
import { Dialog } from "@/components/dialog"
import { useAutosave } from "@/components/use-autosave"
import { saveNote, saveQuick, type NoteDraft, type QuickDraft } from "@/app/(vault)/notes/actions"
import type { Note, QuickNote, Topic } from "@/lib/data"

const lowlight = createLowlight(common)

function moveSection(editor: Editor, direction: -1 | 1) {
  const { doc, selection, tr } = editor.state
  const children = Array.from({ length: doc.childCount }, (_, index) => doc.child(index))
  const sections: number[] = []
  children.forEach((node, index) => { if (node.type.name === "heading" && node.attrs.level <= 2) sections.push(index) })
  const block = selection.$from.index(0)
  const current = sections.findLastIndex((start) => start <= block)
  const target = current + direction
  if (current < 0 || target < 0 || target >= sections.length) return
  const first = Math.min(current, target)
  const start = sections[first]
  const middle = sections[first + 1]
  const end = sections[first + 2] ?? children.length
  const from = children.slice(0, start).reduce((size, node) => size + node.nodeSize, 0)
  const to = children.slice(0, end).reduce((size, node) => size + node.nodeSize, 0)
  editor.view.dispatch(tr.replaceWith(from, to, Fragment.fromArray([...children.slice(middle, end), ...children.slice(start, middle)])))
}

function SaveIndicator({ state }: { state: Pick<ReturnType<typeof useAutosave<unknown>>, "error" | "status" | "flush" | "recovery" | "applyRecovery"> }) {
  return <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
    <span role="status">{state.status}{state.error && ` · ${state.error}`}</span>
    {state.status === "Couldn’t save" && <Button size="sm" variant="outline" onClick={() => void state.flush()}>Retry save</Button>}
    {Boolean(state.recovery) && <Button size="sm" variant="outline" onClick={() => { if (window.confirm("Apply your local draft over the version shown here?")) state.applyRecovery() }}>Apply local draft</Button>}
  </div>
}

const languages = ["python", "javascript", "typescript", "java", "cpp", "c", "csharp", "go", "rust", "sql", "bash", "plaintext"]

export function NoteEditor({ note, topics, owner, language }: { note: Note; topics: Topic[]; owner: string; language: string }) {
  const state = useAutosave<NoteDraft>(`dsa-vault:${owner}:note:${note.id}`, {
    title: note.title, topic_id: note.topic_id ?? "", content: note.content,
  }, note.updated_at, (version, draft) => saveNote(note.id, version, draft))
  const upload = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState("")
  const [uploading, setUploading] = useState(false)
  const [insert, setInsert] = useState<"link" | "math" | null>(null)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ codeBlock: false, link: { openOnClick: false, defaultProtocol: "https" } }),
      TableKit.configure({ table: { resizable: false } }),
      Image.configure({ allowBase64: false }),
      CodeBlockLowlight.configure({ lowlight, defaultLanguage: language }),
      Mathematics.configure({ katexOptions: { throwOnError: false, trust: false } }),
    ],
    content: note.content,
    editorProps: { attributes: { "aria-label": "Note content", class: "note-content" } },
    onUpdate: ({ editor }) => {
      const content = editor.getJSON()
      state.change((previous) => ({ ...previous, content }))
    },
  })

  useEffect(() => {
    const serialized = JSON.stringify(state.value.content)
    if (editor && serialized !== JSON.stringify(editor.getJSON())) {
      editor.commands.setContent(state.value.content, { emitUpdate: false })
    }
  }, [editor, state.value.content])

  async function uploadImage(file?: File) {
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      const form = new FormData()
      form.set("file", file)
      const response = await fetch("/api/note-images", { method: "POST", body: form })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      editor?.chain().focus().setImage({ src: data.path, alt: file.name }).run()
    } catch (error) { setUploadError(error instanceof Error ? error.message : "Could not upload the image.") }
    finally { setUploading(false); if (upload.current) upload.current.value = "" }
  }

  return <div className="grid gap-4">
    <div className="panel grid items-end gap-4 p-4 sm:grid-cols-[2fr_1fr] sm:p-5">
      <Field label="Title" value={state.value.title} maxLength={160} onChange={(event) => state.change((previous) => ({ ...previous, title: event.target.value }))} />
      <TopicSelect topics={topics} key={state.value.topic_id} value={state.value.topic_id} onChange={(value) => state.change((previous) => ({ ...previous, topic_id: value }))} />
      <SaveIndicator state={state} />
    </div>
    <div className="panel min-w-0">
      <div role="toolbar" aria-label="Note formatting" className="flex flex-wrap gap-0.5 border-b p-2">
        <Tool label="Undo" icon={Undo2} run={() => editor?.chain().focus().undo().run()} />
        <Tool label="Redo" icon={Redo2} run={() => editor?.chain().focus().redo().run()} />
        <Tool label="Heading" icon={Heading1} run={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} />
        <Tool label="Subheading" icon={Heading2} run={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} />
        <Tool label="Bold" icon={Bold} run={() => editor?.chain().focus().toggleBold().run()} />
        <Tool label="Italic" icon={Italic} run={() => editor?.chain().focus().toggleItalic().run()} />
        <Tool label="Bullet list" icon={List} run={() => editor?.chain().focus().toggleBulletList().run()} />
        <Tool label="Numbered list" icon={ListOrdered} run={() => editor?.chain().focus().toggleOrderedList().run()} />
        <Tool label="Code block" icon={Code2} run={() => editor?.chain().focus().toggleCodeBlock({ language }).run()} />
        <select aria-label="Code block language" className="editor-language" defaultValue={language} onChange={(event) => editor?.chain().focus().updateAttributes("codeBlock", { language: event.target.value }).run()}>
          {Array.from(new Set([language, ...languages])).map((item) => <option key={item}>{item}</option>)}
        </select>
        <Tool label="Insert table" icon={Table2} run={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <Tool label="Insert link" icon={Link2} run={() => setInsert("link")} />
        <Tool label={uploading ? "Uploading image" : "Upload image"} icon={ImagePlus} run={() => { if (!uploading) upload.current?.click() }} />
        <Tool label="Insert math" icon={Sigma} run={() => setInsert("math")} />
        <Tool label="Move section up" icon={ArrowUp} run={() => { if (editor) moveSection(editor, -1) }} />
        <Tool label="Move section down" icon={ArrowDown} run={() => { if (editor) moveSection(editor, 1) }} />
        <input ref={upload} className="hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => void uploadImage(event.target.files?.[0])} />
      </div>
      {uploadError && <p role="alert" className="px-4 pt-2 text-sm text-destructive">{uploadError}</p>}
      <EditorContent editor={editor} />
    </div>
    <Dialog title={insert === "math" ? "Insert inline math" : "Insert link"} open={insert !== null} onOpenChange={(open) => { if (!open) setInsert(null) }}>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault()
        const value = String(new FormData(event.currentTarget).get("insert") ?? "").trim()
        if (insert === "math") editor?.chain().focus().insertInlineMath({ latex: value }).run()
        else editor?.chain().focus().extendMarkRange("link").setLink({ href: value }).run()
        setInsert(null)
      }}>
        <Field required label={insert === "math" ? "LaTeX" : "URL"} name="insert" type={insert === "math" ? "text" : "url"} />
        <Button type="submit">Insert</Button>
      </form>
    </Dialog>
  </div>
}

function Tool({ label, icon: Icon, run }: { label: string; icon: typeof Bold; run: () => void }) {
  return <Button type="button" variant="ghost" size="icon" title={label} aria-label={label} onMouseDown={(event) => event.preventDefault()} onClick={run}><Icon /></Button>
}

export function QuickEditor({ note, topics, owner, problems = [] }: { note: QuickNote; topics: Topic[]; owner: string; problems?: { id: string; title: string }[] }) {
  const state = useAutosave<QuickDraft>(`dsa-vault:${owner}:quick:${note.id}`, {
    content: note.content, topic_id: note.topic_id ?? "", problem_id: note.problem_id ?? "",
  }, note.updated_at, (version, draft) => saveQuick(note.id, version, draft))
  return <div className="panel grid gap-4 p-5">
    <TextField label="Observation" rows={8} value={state.value.content} maxLength={20000} onChange={(event) => state.change((previous) => ({ ...previous, content: event.target.value }))} />
    <div className="grid gap-3 sm:grid-cols-2">
      <TopicSelect topics={topics} key={state.value.topic_id} value={state.value.topic_id} onChange={(value) => state.change((previous) => ({ ...previous, topic_id: value }))} />
      {problems.length > 0 && <label className="field">Problem<select value={state.value.problem_id} onChange={(event) => state.change((previous) => ({ ...previous, problem_id: event.target.value }))}><option value="">No linked problem</option>{problems.map((problem) => <option key={problem.id} value={problem.id}>{problem.title}</option>)}</select></label>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <SaveIndicator state={state} />
      <ActionForm action={convertQuickNote} submit="Convert to learning note" variant="outline" compact
        disabled={state.status !== "Saved"} confirm="Move this quick note into the learning-note editor?">
        <input type="hidden" name="id" value={note.id} />
      </ActionForm>
    </div>
  </div>
}
