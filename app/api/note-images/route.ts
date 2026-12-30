import { NextResponse } from "next/server"
import { workspace } from "@/lib/supabase/server"
import { uuid } from "@/lib/mutations"
import { screenshotColumns, sheetNoteKind, sheetNoteTarget } from "@/lib/sheet-notes"

const extensions: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" }

export async function POST(request: Request) {
  const session = await workspace()
  if (!session) return NextResponse.json({ error: "Sign in to upload screenshots." }, { status: 401 })
  const { db, owner } = session
  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  if (!(file instanceof File) || !extensions[file.type] || file.size > 4 * 1024 * 1024 || file.size === 0) {
    return NextResponse.json({ error: "Choose a PNG, JPEG, GIF, or WebP up to 4 MB." }, { status: 400 })
  }

  let attachment: { relation: "problem_id" | "pattern_id"; id: string } | undefined
  if (form?.has("kind")) {
    const kind = sheetNoteKind.safeParse(form.get("kind"))
    const id = uuid.safeParse(form.get("id"))
    if (!kind.success || !id.success) return NextResponse.json({ error: "Choose a valid sheet note." }, { status: 400 })
    const target = sheetNoteTarget[kind.data]
    const { data, error } = await db.from(target.table).select("id").eq("id", id.data).or(target.filter).maybeSingle()
    if (error) return NextResponse.json({ error: "Could not check the note. Try again." }, { status: 502 })
    if (!data) return NextResponse.json({ error: "This note is unavailable." }, { status: 404 })
    attachment = { relation: target.relation, id: id.data }
  }

  const name = `${attachment ? "sheet-" : ""}${crypto.randomUUID()}.${extensions[file.type]}`
  const key = `${owner}/${name}`
  const bucket = db.storage.from("note-images")
  const { error } = await bucket.upload(key, file, { contentType: file.type })
  if (error) return NextResponse.json({ error: "Could not store this image." }, { status: 502 })

  const path = `/api/note-images/${name}`
  if (!attachment) return NextResponse.json({ path })

  const created = await db.from("sheet_screenshots").insert({
    [attachment.relation]: attachment.id,
    object_name: name,
    label: file.name.trim().slice(0, 200) || "Screenshot",
  }).select(screenshotColumns).single()
  if (created.error) {
    await bucket.remove([key])
    return NextResponse.json({ error: "Could not attach this image." }, { status: 502 })
  }
  return NextResponse.json({ path, screenshot: created.data })
}
