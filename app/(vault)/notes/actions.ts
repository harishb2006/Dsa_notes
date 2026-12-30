"use server"

import type { JSONContent } from "@tiptap/react"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, optionalId, uuid } from "@/lib/mutations"

export type NoteDraft = { title: string; topic_id: string; content: JSONContent }
export type QuickDraft = { content: string; topic_id: string; problem_id: string }
export type SaveResult = { updatedAt?: string; error?: string; conflict?: boolean }

async function persist(table: "notes" | "quick_notes", id: string, version: string, payload: Record<string, unknown>): Promise<SaveResult> {
  const { db } = await authenticated()
  const result = await db.from(table).update(payload).eq("id", uuid.parse(id)).eq("updated_at", z.iso.datetime({ offset: true }).parse(version)).select("updated_at").maybeSingle()
  checked(result)
  if (!result.data) return { error: "This note changed elsewhere. Your draft is saved on this device.", conflict: true }
  revalidatePath("/", "layout")
  return { updatedAt: result.data.updated_at }
}

export async function saveNote(id: string, version: string, draft: NoteDraft): Promise<SaveResult> {
  try {
    const content = z.object({ type: z.literal("doc"), content: z.array(z.unknown()).optional() }).parse(draft.content)
    if (JSON.stringify(content).length > 450000) return { error: "This note is too large. Split it into smaller notes." }
    return await persist("notes", id, version, {
      title: z.string().max(160).parse(draft.title.trim()) || "Untitled note",
      topic_id: optionalId.parse(draft.topic_id),
      content,
    })
  } catch (error) { return { error: actionError(error).error } }
}

export async function saveQuick(id: string, version: string, draft: QuickDraft): Promise<SaveResult> {
  try {
    return await persist("quick_notes", id, version, {
      content: z.string().min(1, "Keep at least one character or delete the note.").max(20000).parse(draft.content.trim()),
      problem_id: optionalId.parse(draft.problem_id),
      topic_id: optionalId.parse(draft.topic_id),
    })
  } catch (error) { return { error: actionError(error).error } }
}
