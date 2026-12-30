"use server"

import { revalidatePath } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, uuid, type ActionResult } from "@/lib/mutations"
import { difficulties } from "@/lib/problems"
import { practiceGroups, practiceNumbers } from "@/lib/practice"

import { attemptPageSize, privateNoteImagePath, screenshotColumns, sheetNoteKind, sheetNoteTarget, sheetProblemFilter, type ProblemAttempt, type SheetNotePage, type SheetNoteSummary, type SheetNoteKind, type SheetScreenshot } from "@/lib/sheet-notes"

const topicAliases: Record<string, string> = {
  "Linked List": "Linked Lists",
  "Stack": "Stack and Queue",
  "Heap / Priority Queue": "Heaps",
}

export async function installPracticeSheet(): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const canonical = new Set(practiceNumbers)
    const groups = practiceGroups.map(({ number, name, entries }) => ({
      number, name, topic: topicAliases[name],
      entries: entries.filter((entry) => canonical.has(entry.number)).map(({ number, title, difficulty, url }) => ({ number, title, difficulty, url })),
    }))
    checked(await db.rpc("install_practice_sheet", { groups }))
    revalidatePath("/", "layout")
    return { success: "The practice sheet is ready." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function loadSheetNotebook(kindValue: SheetNoteKind, recordId: string): Promise<ActionResult & {
  pages?: SheetNoteSummary[]; screenshots?: SheetScreenshot[]
}> {
  try {
    const { db } = await authenticated()
    const kind = sheetNoteKind.parse(kindValue)
    const id = uuid.parse(recordId)
    const target = sheetNoteTarget[kind]
    const [item, images] = await Promise.all([
      db.from(target.table).select("id").eq("id", id).or(target.filter).single(),
      db.from("sheet_screenshots").select(screenshotColumns).eq(target.relation, id).order("created_at").order("id"),
    ])
    checked(item)
    checked(images)
    const pages: SheetNoteSummary[] = []
    for (let offset = 0; ; offset += 100) {
      const result = await db.from("sheet_note_pages").select("id,title").eq(target.relation, id)
        .order("created_at").order("id").range(offset, offset + 99)
      checked(result)
      pages.push(...(result.data ?? []))
      if (!result.data || result.data.length < 100) break
    }
    return { pages, screenshots: images.data ?? [] }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function loadSheetNotePage(kindValue: SheetNoteKind, recordId: string, pageId: string): Promise<ActionResult & { page?: SheetNotePage }> {
  try {
    const { db } = await authenticated()
    const target = sheetNoteTarget[sheetNoteKind.parse(kindValue)]
    const result = await db.from("sheet_note_pages").select("id,title,document").eq(target.relation, uuid.parse(recordId)).eq("id", uuid.parse(pageId)).single()
    checked(result)
    return { page: result.data as SheetNotePage }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

const notebookPage = z.object({
  id: uuid,
  title: z.string().trim().max(120).transform((title) => title || "Untitled"),
  document: z.object({ type: z.literal("doc"), content: z.array(z.json()) }),
})

export async function saveSheetNotePage(kindValue: SheetNoteKind, recordId: string, draft: { id: string; title: string; document: string }, isNew: boolean): Promise<ActionResult & { page?: SheetNotePage }> {
  try {
    const { db } = await authenticated()
    const target = sheetNoteTarget[sheetNoteKind.parse(kindValue)]
    const id = uuid.parse(recordId)
    const serialized = draft.document
    if (!serialized || new TextEncoder().encode(serialized).length > 450000) return { error: "This page is too large to save." }
    const { id: pageId, title, document } = notebookPage.parse({ ...draft, document: JSON.parse(serialized) })
    const nodes: unknown[] = [document]
    while (nodes.length) {
      const node = nodes.pop() as { type?: string; attrs?: { src?: unknown }; content?: typeof nodes }
      if (node?.type === "image" && (typeof node.attrs?.src !== "string" || !privateNoteImagePath.test(node.attrs.src))) {
        return { error: "Add pictures through the editor’s image button." }
      }
      if (Array.isArray(node?.content)) nodes.push(...node.content)
    }
    const payload = { title, document }
    if (isNew) {
      checked(await db.from(target.table).select("id").eq("id", id).or(target.filter).single())
      const insert = await db.from("sheet_note_pages").insert({ id: pageId, [target.relation]: id, ...payload }).select("id,title,document").single()
      if (insert.error?.code !== "23505") {
        checked(insert)
        return { page: insert.data as SheetNotePage }
      }
      return loadSheetNotePage(kindValue, id, pageId)
    }
    const update = await db.from("sheet_note_pages").update(payload).eq(target.relation, id).eq("id", pageId).select("id,title,document").single()
    checked(update)
    return { page: update.data as SheetNotePage }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function deleteSheetNotePage(kindValue: SheetNoteKind, recordId: string, pageId: string): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const target = sheetNoteTarget[sheetNoteKind.parse(kindValue)]
    checked(await db.from("sheet_note_pages").delete().eq(target.relation, uuid.parse(recordId)).eq("id", uuid.parse(pageId)).select("id").single())
    return { success: "Page deleted." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function saveSheetAttempt(recordId: string, attemptId: string, snippet: string): Promise<ActionResult & { attempt?: ProblemAttempt }> {
  try {
    const { db } = await authenticated()
    const problemId = uuid.parse(recordId)
    const id = uuid.parse(attemptId)
    const code = z.string().max(30000).parse(snippet)
    if (!code.trim()) return { error: "Add a code snippet before saving an attempt." }
    checked(await db.from("problems").select("id").eq("id", problemId).or(sheetProblemFilter).single())
    const result = await db.from("problem_attempts").insert({ id, problem_id: problemId, code }).select("id,code,created_at").single()
    if (result.error?.code === "23505") {
      const previous = await db.from("problem_attempts").select("id,code,created_at").eq("id", id).eq("problem_id", problemId).single()
      checked(previous)
      return { success: "Attempt saved.", attempt: previous.data! }
    }
    checked(result)
    return { success: "Attempt saved.", attempt: result.data! }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

const problemUrl = z.string().max(2048).pipe(z.url({ protocol: /^https?$/ }))

function problemDetails(form: FormData, daily = false) {
  return {
    title: z.string().min(1, "Enter a title.").max(160).parse(field(form, "title")),
    difficulty: daily && !field(form, "difficulty") ? null : z.enum(difficulties).parse(field(form, "difficulty")),
    url: (daily ? problemUrl : z.union([z.literal(""), problemUrl])).parse(field(form, "url")),
  }
}

export async function addSheetProblem(_: ActionResult, form: FormData): Promise<ActionResult & { href?: string }> {
  try {
    const { db } = await authenticated()
    const group = z.coerce.number().int().parse(field(form, "group"))
    if (!practiceGroups.some((item) => item.number === group)) return { error: "Choose a topic." }
    const result = await db.from("problems").insert({ ...problemDetails(form), sheet_group: group }).select("id").single()
    checked(result)
    revalidatePath("/sheet")
    return { success: "Problem added.", href: `/sheet?group=${group}#problem-${result.data!.id}` }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function editSheetProblem(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = uuid.parse(form.get("id"))
    const title = z.string().min(1).max(160).parse(field(form, "title"))
    const difficulty = z.enum(difficulties).parse(form.get("difficulty"))
    const url = z.string().max(2048).pipe(z.url({ protocol: /^https?$/ })).parse(field(form, "url"))
    checked(await db.from("problems").update({ title, difficulty, url }).eq("id", id).or(sheetProblemFilter).select("id").single())
    revalidatePath("/sheet")
    return { success: "Problem updated." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function removeSheetScreenshot(screenshotId: string): Promise<ActionResult> {
  try {
    const { db, owner } = await authenticated()
    const id = uuid.parse(screenshotId)
    const image = await db.from("sheet_screenshots").select("object_name").eq("id", id).single()
    checked(image)
    checked(await db.storage.from("note-images").remove([`${owner}/${image.data!.object_name}`]))
    checked(await db.from("sheet_screenshots").delete().eq("id", id).select("id").single())
    return {}
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function finishSheetReview(id: string, attempt: string): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const problem = uuid.parse(id)
    checked(await db.from("problems").select("id").eq("id", problem).or(sheetProblemFilter).single())
    checked(await db.rpc("record_revision", { problem, attempt: uuid.parse(attempt), result: "Remembered" }))
    revalidatePath("/sheet")
    revalidatePath("/daily")
    return { success: "Review recorded." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function loadProblemAttempts(recordId: string, offset: number): Promise<ActionResult & { attempts?: ProblemAttempt[]; more?: boolean }> {
  try {
    const { db } = await authenticated()
    const start = z.number().int().min(0).parse(offset)
    const result = await db.from("problem_attempts").select("id,code,created_at").eq("problem_id", uuid.parse(recordId))
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + attemptPageSize)
    checked(result)
    const attempts = result.data ?? []
    return { attempts: attempts.slice(0, attemptPageSize), more: attempts.length > attemptPageSize }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
