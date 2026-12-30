"use client"

import Image from "next/image"
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react"
import { FileText, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react"
import { Dialog } from "@/components/dialog"
import { Field } from "@/components/fields"
import { Button } from "@/components/ui/button"
import { deleteSheetNotePage, editSheetProblem, finishSheetReview, loadProblemAttempts, loadSheetNotePage, loadSheetNotebook, removeSheetScreenshot, saveSheetAttempt, saveSheetNotePage } from "@/app/(vault)/sheet/actions"
import { emptyNoteDocument, noteCodeBlocks, type ProblemAttempt, type SheetNotePage, type SheetNoteSummary, type SheetNoteKind, type SheetScreenshot } from "@/lib/sheet-notes"
import { ActionForm } from "@/components/action-form"
import { SheetNoteDocument } from "@/components/sheet-note-document"
import { problemDifficulties, type Difficulty } from "@/lib/problem-values"

type NoteTarget = { kind: SheetNoteKind; id: string }

type ProblemDetails = { url: string; difficulty: Difficulty | null; daily?: boolean }
type NoteDialog = NoteTarget & { title: string; solved?: boolean; editProblem?: ProblemDetails }
const OpenNotes = createContext<(target: NoteDialog, button: HTMLButtonElement) => void>(() => {})

export function SheetNotesProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<NoteDialog | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return <OpenNotes.Provider value={(note, button) => {
    trigger.current = button
    setTarget(note)
  }}>
    {children}
    {target && <Dialog open fullScreen={!target.editProblem} title={target.editProblem ? "Edit problem" : `${target.title} · ${target.kind === "topic" ? "Revision notes" : "Problem notes"}`}
      onOpenChange={(value) => {
        if (value || saving || (dirty && !window.confirm("Discard unsaved note changes?"))) return
        setTarget(null)
        setDirty(false)
      }}
      onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus() }}
    >
      {target.editProblem
        ? <ProblemEditor id={target.id} title={target.title} details={target.editProblem} onChange={setDirty} onClose={() => { setDirty(false); setTarget(null) }} />
        : <OpenSheetNote kind={target.kind} id={target.id} solved={target.solved} onChange={setDirty} onSaving={setSaving} />}
    </Dialog>}
  </OpenNotes.Provider>
}

export function SheetNotes(props: NoteDialog) {
  const open = useContext(OpenNotes)
  const label = props.kind === "topic" ? "Topic revision notes" : "Notes"
  return <Button type="button" variant="ghost" size="sm" aria-haspopup="dialog" aria-label={`${label} for ${props.title}`}
    onClick={(event) => open(props, event.currentTarget)}><FileText /> {label}</Button>
}

export function SheetProblemEdit({ id, title, url, difficulty, daily }: { id: string; title: string } & ProblemDetails) {
  const open = useContext(OpenNotes)
  return <Button type="button" variant="ghost" size="sm" aria-haspopup="dialog" aria-label={`Edit problem ${title}`} title="Edit problem"
    onClick={(event) => open({ kind: "problem", id, title, editProblem: { url, difficulty, daily } }, event.currentTarget)}><Pencil /></Button>
}

function ProblemEditor({ id, title, details, onChange, onClose }: {
  id: string; title: string; details: ProblemDetails; onChange: (dirty: boolean) => void; onClose: () => void
}) {
  return <div onChange={() => onChange(true)}>
    <ActionForm action={editSheetProblem} submit="Save problem" onSuccess={onClose}>
      <input type="hidden" name="id" value={id} />
      <Field label="Title" name="title" required maxLength={160} defaultValue={title} />
      <label className="field">Difficulty
        <select name="difficulty" aria-label="Difficulty" defaultValue={details.difficulty ?? ""}>
          {details.daily && <option value="">Unrated</option>}{problemDifficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
        </select>
      </label>
      <Field label="Problem link" name="url" type="url" required={details.daily} maxLength={2048} defaultValue={details.url} />
    </ActionForm>
  </div>
}

function OpenSheetNote({ kind, id, solved, onChange, onSaving }: NoteTarget & {
  solved?: boolean; onChange: (dirty: boolean) => void; onSaving: (saving: boolean) => void
}) {
  const [pages, setPages] = useState<SheetNoteSummary[] | null>(null)
  const [screenshots, setScreenshots] = useState<SheetScreenshot[]>([])
  const [active, setActive] = useState<SheetNotePage | null>(null)
  const [draft, setDraft] = useState<SheetNotePage | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [preview, setPreview] = useState<number>()
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [retry, setRetry] = useState(0)
  const [pending, start] = useTransition()
  const [uploading, setUploading] = useState(false)
  const [recentAttempts, setRecentAttempts] = useState<ProblemAttempt[]>([])
  const dirty = useRef(false)
  const attempt = useRef<string>(null)

  useEffect(() => {
    let mounted = true
    async function openNotebook() {
      try {
        const result = await loadSheetNotebook(kind, id)
        if (!mounted) return
        if (!result.pages) { setError(result.error ?? "Could not load the notebook."); return }
        setPages(result.pages)
        setScreenshots(result.screenshots ?? [])
        if (result.pages[0]) {
          const first = await loadSheetNotePage(kind, id, result.pages[0].id)
          if (!mounted) return
          if (first.page) setActive((current) => current ?? first.page!)
          else setError(first.error ?? "Could not open the page.")
        }
      } catch {
        if (mounted) setError("Could not load the notebook. Try again.")
      }
    }
    void openNotebook()
    return () => { mounted = false }
  }, [kind, id, retry])

  function discard() {
    if (dirty.current && !window.confirm("Discard unsaved changes?")) return false
    dirty.current = false
    setDraft(null)
    onChange(false)
    return true
  }

  function resetFeedback() {
    setError("")
    setNotice("")
    setPreview(undefined)
    setConfirmDelete(false)
    attempt.current = null
  }

  function setDraftFields(changes: Partial<SheetNotePage>) {
    dirty.current = true
    onChange(true)
    setDraft((current) => current && { ...current, ...changes })
  }

  function choose(page: SheetNoteSummary) {
    if (pending || uploading || !discard()) return
    resetFeedback()
    start(async () => {
      try {
        const result = await loadSheetNotePage(kind, id, page.id)
        if (result.page) setActive(result.page)
        else setError(result.error ?? "Could not open the page.")
      } catch { setError("Could not open the page. Try again.") }
    })
  }

  function write(operation: () => Promise<void>) {
    if (pending || uploading) return
    onSaving(true)
    setError("")
    setNotice("")
    start(async () => {
      try { await operation() }
      catch { setError("Could not save changes. Try again.") }
      finally { onSaving(false) }
    })
  }

  const codes = kind === "problem" && active ? noteCodeBlocks(active.document) : []
  const selectedId = draft?.id ?? active?.id
  if (!pages) return error
    ? <div className="grid gap-3"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => {
      setError("")
      setRetry((value) => value + 1)
    }}>Retry</Button></div>
    : <p role="status" className="text-sm text-muted-foreground">Loading notebook…</p>

  return <div className="grid gap-5">
    <div className="notebook-layout">
      <aside className="notebook-pages">
        <div className="flex items-center justify-between gap-2">
          <h3>Pages</h3>
          <Button type="button" size="sm" variant="outline" disabled={pending || uploading} onClick={() => {
            if (!discard()) return
            resetFeedback()
            setDraft({ id: crypto.randomUUID(), title: "", document: emptyNoteDocument })
          }}><Plus /> New page</Button>
        </div>
        <nav className="notebook-page-list" aria-label="Note pages">
          {pages.map((page) => <Button key={page.id} type="button" size="sm" variant={selectedId === page.id ? "outline" : "ghost"}
            className="justify-start" aria-current={selectedId === page.id ? "page" : undefined} disabled={pending || uploading} onClick={() => choose(page)}>
            <FileText /><span className="truncate">{page.title}</span>
          </Button>)}
        </nav>
      </aside>
      <div className="grid min-w-0 content-start gap-4">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        {draft ? <>
          <input className="notebook-title-input" aria-label="Page title" placeholder="Untitled" maxLength={120} disabled={pending}
            value={draft.title} onChange={(event) => setDraftFields({ title: event.target.value })} />
          <SheetNoteDocument key={`edit-${draft.id}`} content={draft.document} editable
            onChange={(document) => setDraftFields({ document })} onUploading={(value) => { setUploading(value); onSaving(value) }} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending || uploading} onClick={() => write(async () => {
              const result = await saveSheetNotePage(kind, id, { ...draft, document: JSON.stringify(draft.document) }, !pages.some((page) => page.id === draft.id))
              if (!result.page) { setError(result.error ?? "Could not save the page."); return }
              const page = result.page
              setPages((items) => items?.some((item) => item.id === page.id)
                ? items.map((item) => item.id === page.id ? { id: page.id, title: page.title } : item)
                : [...(items ?? []), { id: page.id, title: page.title }])
              setActive(page)
              dirty.current = false
              onChange(false)
              setDraft(null)
              setNotice("Page saved.")
            })}>{pending ? "Saving…" : "Save page"}</Button>
            <Button type="button" variant="ghost" disabled={pending || uploading} onClick={() => { if (discard()) resetFeedback() }}>Cancel</Button>
          </div>
        </> : active ? <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="break-words">{active.title}</h2>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => { resetFeedback(); setDraft(active) }}><Pencil /> Edit page</Button>
              <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => { resetFeedback(); setConfirmDelete(true) }}><Trash2 /> Delete page</Button>
            </div>
          </div>
          {confirmDelete && <section className="grid gap-3 rounded-lg border p-4">
            <h3>Delete “{active.title}”?</h3>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="danger" disabled={pending} onClick={() => write(async () => {
                const result = await deleteSheetNotePage(kind, id, active.id)
                if (!result.success) { setError(result.error ?? "Could not delete the page."); return }
                const remaining = pages.filter((page) => page.id !== active.id)
                setPages(remaining)
                setActive(null)
                setConfirmDelete(false)
                setNotice("Page deleted.")
                if (remaining[0]) {
                  const next = await loadSheetNotePage(kind, id, remaining[0].id)
                  if (next.page) setActive(next.page)
                }
              })}>Confirm delete</Button>
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </div>
          </section>}
          <SheetNoteDocument key={`read-${active.id}`} content={active.document} />
          {codes.length > 0 && preview === undefined && <div><Button type="button" variant="outline" size="sm"
            onClick={() => { resetFeedback(); setPreview(0) }}>Preview code attempt</Button></div>}
          {preview !== undefined && <section className="grid min-w-0 gap-3 rounded-lg border p-4">
            <h3>Preview attempt</h3>
            {codes.length > 1 && <label className="field">Code block<select value={preview} disabled={pending} onChange={(event) => {
              setPreview(Number(event.target.value))
              attempt.current = null
            }}>{codes.map((_, index) => <option key={index} value={index}>Code block {index + 1}</option>)}</select></label>}
            <pre className="code"><code>{codes[preview]}</code></pre>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={pending} onClick={() => write(async () => {
                const key = attempt.current ??= crypto.randomUUID()
                const result = await saveSheetAttempt(id, key, codes[preview])
                if (!result.attempt) { setError(result.error ?? "Could not save the attempt."); return }
                const saved = result.attempt
                setRecentAttempts((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
                attempt.current = null
                setPreview(undefined)
                setNotice("Attempt saved.")
              })}>Save attempt</Button>
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setPreview(undefined)}>Back to page</Button>
            </div>
          </section>}
        </> : <p className="text-sm text-muted-foreground">{pages.length ? "Choose a page." : "Create a page to start taking notes."}</p>}
        {kind === "problem" && <AttemptHistory id={id} recentAttempts={recentAttempts} />}
        <details className="border-t pt-4">
          <summary className="cursor-pointer text-sm font-semibold">Attachments{screenshots.length ? ` (${screenshots.length})` : ""}</summary>
          <div className="mt-2"><Screenshots kind={kind} id={id} saved={screenshots} /></div>
        </details>
        {solved && <ReviewButton id={id} />}
      </div>
    </div>
  </div>
}

function AttemptHistory({ id, recentAttempts }: { id: string; recentAttempts: ProblemAttempt[] }) {
  const [attempts, setAttempts] = useState<ProblemAttempt[]>([])
  const [offset, setOffset] = useState(0)
  const [more, setMore] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const initial = useRef(false)

  function load(startAt: number) {
    if (pending) return
    setError("")
    start(async () => {
      try {
        const result = await loadProblemAttempts(id, startAt)
        if (!result.attempts) { setError(result.error ?? "Could not load attempts. Try again."); return }
        const page = result.attempts
        setAttempts((current) => startAt ? [...new Map([...current, ...page].map((item) => [item.id, item])).values()] : page)
        setOffset(startAt + page.length)
        setMore(Boolean(result.more))
        setLoaded(true)
      } catch { setError("Could not load attempts. Try again.") }
    })
  }

  const visible = [...new Map([...recentAttempts, ...attempts].map((item) => [item.id, item])).values()]

  return <details className="border-t pt-4" onToggle={(event) => {
    if (event.currentTarget.open && !initial.current) {
      initial.current = true
      load(0)
    }
  }}>
    <summary className="cursor-pointer text-sm font-semibold">Saved attempts</summary>
    <div className="mt-3 grid gap-2">
      {visible.map((item) => <details key={item.id} className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
        </summary>
        <pre className="code mt-2"><code>{item.code}</code></pre>
      </details>)}
      {!visible.length && loaded && <p className="text-sm text-muted-foreground">Save an attempt to keep a copy of your code.</p>}
      {pending && <p role="status" className="text-sm text-muted-foreground">Loading attempts…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {(error || (loaded && more)) && <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => load(offset)}>{error ? "Retry" : "Load older attempts"}</Button>}
    </div>
  </details>
}

function Screenshots({ kind, id, saved }: NoteTarget & { saved: SheetScreenshot[] }) {
  const [screenshots, setScreenshots] = useState(saved)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const input = useRef<HTMLInputElement>(null)

  function upload(file?: File) {
    if (!file || pending) return
    setError("")
    start(async () => {
      try {
        const form = new FormData()
        form.set("file", file)
        form.set("kind", kind)
        form.set("id", id)
        const response = await fetch("/api/note-images", { method: "POST", body: form })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || "Could not upload screenshot.")
        setScreenshots((current) => [...current, result.screenshot])
      } catch { setError("Could not upload the screenshot. Choose a PNG, JPEG, GIF, or WebP up to 4 MB and try again.") }
    })
  }

  return <section className="border-t pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3>Screenshots</h3>
      <input ref={input} type="file" aria-label="Screenshot file" hidden accept="image/png,image/jpeg,image/gif,image/webp" onChange={(event) => {
        upload(event.currentTarget.files?.[0])
        event.currentTarget.value = ""
      }} />
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}><ImagePlus /> {pending ? "Working…" : "Add screenshot"}</Button>
    </div>
    {screenshots.length > 0 && <ul className="mt-3 grid grid-cols-2 gap-2">
      {screenshots.map((screenshot) => {
        const url = `/api/note-images/${screenshot.object_name}`
        return <li key={screenshot.id} className="min-w-0 overflow-hidden rounded-lg border">
          <a href={url} target="_blank" rel="noreferrer" className="block bg-muted">
            <Image unoptimized src={url} alt={screenshot.label} width={200} height={112} className="h-24 w-full object-contain" />
          </a>
          <div className="flex items-center justify-between gap-1 px-2 py-1">
            <span className="truncate text-xs text-muted-foreground">{screenshot.label}</span>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${screenshot.label}`} disabled={pending} onClick={() => {
              if (!window.confirm("Remove this screenshot?")) return
              setError("")
              start(async () => {
                try {
                  const result = await removeSheetScreenshot(screenshot.id)
                  if (result.error) setError(result.error)
                  else setScreenshots((images) => images.filter((image) => image.id !== screenshot.id))
                } catch { setError("Could not remove the screenshot. Try again.") }
              })
            }}><Trash2 /></Button>
          </div>
        </li>
      })}
    </ul>}
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </section>
}

function ReviewButton({ id }: { id: string }) {
  const attempt = useRef<string>(null)
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ success?: string; error?: string }>({})
  return <div className="flex flex-wrap items-center gap-2 border-t pt-4">
    <Button type="button" size="sm" variant="outline" disabled={pending || Boolean(result.success)} onClick={() => {
      attempt.current ??= crypto.randomUUID()
      start(async () => {
        try { setResult(await finishSheetReview(id, attempt.current!)) }
        catch { setResult({ error: "Could not record this review. Try again." }) }
      })
    }}>{pending ? "Recording…" : "Reviewed · remembered"}</Button>
    {(result.success || result.error) && <span role="status" className={result.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{result.error || result.success}</span>}
  </div>
}
