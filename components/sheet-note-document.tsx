"use client"

import { useRef, useState } from "react"
import { EditorContent, Extension, useEditor, useEditorState, type Editor, type JSONContent } from "@tiptap/react"
import { TextSelection } from "@tiptap/pm/state"
import { canSplit } from "@tiptap/pm/transform"
import StarterKit from "@tiptap/starter-kit"
import Image from "@tiptap/extension-image"
import { Bold, Italic, Heading2, List, ListOrdered, Code2, ImagePlus, Quote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { privateNoteImagePath } from "@/lib/sheet-notes"

const NotebookImage = Image.extend({
  parseHTML() {
    return [{ tag: 'img[src^="/api/note-images/"]' }]
  },
})

const HeadingBreak = Extension.create({
  name: "notebookHeadingBreak",
  priority: 200,
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state, view, commands } = this.editor
        const { selection, schema, tr } = state
        const { $from, empty } = selection
        if (!empty || $from.parent.type !== schema.nodes.heading) return false
        if (!$from.parent.content.size) return commands.setParagraph()
        if (!$from.parentOffset) return false
        const after = [{ type: schema.nodes.paragraph }]
        if (!canSplit(tr.doc, selection.from, 1, after)) return false
        tr.split(selection.from, 1, after)
        tr.setSelection(TextSelection.create(tr.doc, selection.from + 2))
        view.dispatch(tr.scrollIntoView())
        return true
      },
    }
  },
})

function toggleNotebookHeading(editor: Editor) {
  const { state, view } = editor
  const { selection, schema, tr } = state
  const { $from, empty, from, to } = selection
  const block = $from.parent
  if (block.type !== schema.nodes.paragraph && block.type !== schema.nodes.heading) return
  if (empty) {
    editor.chain().focus().toggleHeading({ level: 2 }).run()
    return
  }
  const end = Math.min(to, $from.end())
  if (end <= from) return
  const type = block.type === schema.nodes.heading ? schema.nodes.paragraph : schema.nodes.heading
  const attrs = type === schema.nodes.heading ? { level: 2 } : undefined
  if (end < $from.end()) {
    if (!canSplit(tr.doc, end)) return
    tr.split(end)
  }
  let nodePos = $from.before()
  if (from > $from.start()) {
    if (!canSplit(tr.doc, from)) return
    tr.split(from)
    nodePos = from + 1
  }
  const before = tr.doc.resolve(nodePos)
  const index = before.index()
  if (!before.parent.canReplaceWith(index, index + 1, type)) return
  tr.setNodeMarkup(nodePos, type, attrs)
  tr.setSelection(TextSelection.create(tr.doc, nodePos + 1, nodePos + 1 + end - from))
  view.dispatch(tr.scrollIntoView())
  view.focus()
}

const extensions = [StarterKit.configure({
  heading: { levels: [2, 3] },
  link: false,
}), NotebookImage.configure({ allowBase64: false }), HeadingBreak]

export function SheetNoteDocument({ content, editable = false, onChange, onUploading }: {
  content: JSONContent
  editable?: boolean
  onChange?: (document: JSONContent) => void
  onUploading?: (uploading: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [isEmpty, setIsEmpty] = useState<boolean>()
  const editor = useEditor({
    extensions,
    content,
    editable,
    immediatelyRender: false,
    editorProps: { attributes: editable ? { role: "textbox", "aria-label": "Page content", "aria-multiline": "true" } : {} },
    onUpdate: ({ editor }) => {
      setIsEmpty(editor.isEmpty)
      onChange?.(editor.getJSON())
    },
  })
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold"), italic: editor?.isActive("italic"),
      heading: editor?.isActive("heading", { level: 2 }), bullet: editor?.isActive("bulletList"),
      number: editor?.isActive("orderedList"), code: editor?.isActive("codeBlock"), quote: editor?.isActive("blockquote"),
    }),
  })
  if (!editor) return null

  async function upload(file?: File) {
    if (!editor || !file || inFlight.current) return
    setError("")
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) {
      setError("Choose a PNG, JPEG, GIF, or WebP up to 4 MB.")
      return
    }
    inFlight.current = true
    setUploading(true)
    onUploading?.(true)
    try {
      const form = new FormData()
      form.set("file", file)
      const response = await fetch("/api/note-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok || typeof result.path !== "string" || !privateNoteImagePath.test(result.path)) throw new Error()
      if (!editor.isDestroyed) editor.chain().focus().setImage({ src: result.path, alt: file.name || "Screenshot" }).run()
    } catch { setError("Could not insert the image. Try again.") }
    finally {
      inFlight.current = false
      setUploading(false)
      onUploading?.(false)
    }
  }

  return <div className={editable ? "notebook-document-edit" : ""} onPaste={editable ? (event) => {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith("image/"))
    if (image) { event.preventDefault(); void upload(image) }
  } : undefined}>
    {editable && <div className="notebook-toolbar" role="group" aria-label="Format page">
      {[
        { label: "Heading", icon: Heading2, pressed: active?.heading, run: () => toggleNotebookHeading(editor) },
        { label: "Bold", icon: Bold, pressed: active?.bold, run: () => editor.chain().focus().toggleBold().run() },
        { label: "Italic", icon: Italic, pressed: active?.italic, run: () => editor.chain().focus().toggleItalic().run() },
        { label: "Bullet list", icon: List, pressed: active?.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
        { label: "Numbered list", icon: ListOrdered, pressed: active?.number, run: () => editor.chain().focus().toggleOrderedList().run() },
        { label: "Quote", icon: Quote, pressed: active?.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
        { label: "Code block", icon: Code2, pressed: active?.code, run: () => editor.chain().focus().toggleCodeBlock().run() },
      ].map(({ label, icon: Icon, pressed, run }) => <Button key={label} type="button" size="sm" variant={pressed ? "outline" : "ghost"}
        title={label} aria-label={label} aria-pressed={pressed} onMouseDown={(event) => event.preventDefault()} onClick={run}><Icon /></Button>)}
      <input type="file" ref={input} aria-label="Image file" hidden accept="image/png,image/jpeg,image/gif,image/webp" onChange={(event) => {
        void upload(event.currentTarget.files?.[0])
        event.currentTarget.value = ""
      }} />
      <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={() => input.current?.click()}><ImagePlus />{uploading ? "Inserting…" : "Image"}</Button>
    </div>}
    <div className="relative">
      {editable && (isEmpty ?? editor.isEmpty) && <span aria-hidden="true" className="notebook-placeholder">Start writing…</span>}
      <EditorContent className={editable ? "sheet-doc sheet-doc-edit" : "sheet-doc"} editor={editor} />
    </div>
    {error && <p role="alert" className="p-2 text-sm text-destructive">{error}</p>}
  </div>
}
