import { workspace } from "@/lib/supabase/server"
import type { Session } from "@/lib/data"

export const runtime = "nodejs"
const batch = 200

function csv(value: unknown) {
  const text = value == null ? "" : String(value)
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

async function* problemCsv({ db }: Session) {
  const fields = [
    "title", "url", "topic", "difficulty", "status", "solved_date", "approach", "code", "time_complexity",
    "space_complexity", "mistakes", "personal_notes", "patterns", "last_revised", "next_revision", "struggling", "felt_difficulty", "practice_number", "created_at", "updated_at",
  ]
  yield fields.join(",") + "\r\n"
  for (let start = 0; ; start += batch) {
    const result = await db.from("problems").select("*,topics(name),problem_patterns(patterns(name))").order("id").range(start, start + batch - 1)
    if (result.error) throw result.error
    for (const problem of result.data) {
      const topic = problem.topics as { name: string } | null
      const links = problem.problem_patterns as { patterns: { name: string } | null }[]
      const values = { ...problem, topic: topic?.name, patterns: links.map(({ patterns }) => patterns?.name).filter(Boolean).join(" | ") } as Record<string, unknown>
      yield fields.map((key) => csv(values[key])).join(",") + "\r\n"
    }
    if (result.data.length < batch) return
  }
}

function imagePaths(value: unknown, files: Set<string>) {
  if (!value || typeof value !== "object") return
  if (Array.isArray(value)) {
    for (const child of value) imagePaths(child, files)
    return
  }
  const node = value as { type?: string; attrs?: { src?: unknown }; content?: unknown }
  if (node.type === "image" && typeof node.attrs?.src === "string") {
    const name = node.attrs.src.match(/^\/api\/note-images\/([a-f0-9-]{36}\.(?:png|jpg|webp|gif))$/)?.[1]
    if (name) files.add(name)
  }
  imagePaths(node.content, files)
}

async function* notesJson({ db, owner }: Session) {
  const files = new Set<string>()
  yield '{"format":"dsa-vault-notes","version":1,"exported_at":' + JSON.stringify(new Date().toISOString())
  for (const table of ["topics", "problems", "notes", "quick_notes", "note_problem_links"] as const) {
    yield `,"${table}":[`
    for (let start = 0; ; start += batch) {
      const columns = table === "problems" ? "id,title,topic_id,url" : "*"
      const query = db.from(table).select(columns)
      const result = await (table === "note_problem_links" ? query.order("note_id").order("problem_id") : query.order("id")).range(start, start + batch - 1)
      if (result.error) throw result.error
      for (const [index, value] of result.data.entries()) {
        const { owner_id: _, ...record } = value as unknown as Record<string, unknown>
        void _
        if (table === "notes") imagePaths(record.content, files)
        yield (start || index ? "," : "") + JSON.stringify(record)
      }
      if (result.data.length < batch) break
    }
    yield "]"
  }
  yield ',"images":['
  let first = true
  for (const file of files) {
    const result = await db.storage.from("note-images").download(`${owner}/${file}`)
    const asset = result.data ? {
      file, type: result.data.type, encoding: "base64", content: Buffer.from(await result.data.arrayBuffer()).toString("base64"),
    } : { file, unavailable: true }
    yield (first ? "" : ",") + JSON.stringify(asset)
    first = false
  }
  yield "]}\n"
}

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  const session = await workspace()
  if (!session || (kind !== "problems" && kind !== "notes")) return new Response(null, { status: 404 })
  const generator = kind === "problems" ? problemCsv(session) : notesJson(session)
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const next = await generator.next()
        if (next.done) controller.close()
        else controller.enqueue(encoder.encode(next.value))
      } catch (error) { controller.error(error) }
    },
    async cancel() { await generator.return(undefined) },
  })
  const filename = kind === "problems" ? "dsa-vault-problems.csv" : "dsa-vault-notes.json"
  return new Response(stream, {
    headers: {
      "Content-Type": kind === "problems" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
