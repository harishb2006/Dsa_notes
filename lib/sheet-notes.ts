import type { JSONContent } from "@tiptap/react"
import { z } from "zod"

export const sheetNoteKind = z.enum(["problem", "topic"])
export type SheetNoteKind = z.infer<typeof sheetNoteKind>
export type SheetScreenshot = { id: string; object_name: string; label: string }
export type ProblemAttempt = { id: string; code: string; created_at: string }
export type SheetNoteSummary = { id: string; title: string }
export type SheetNotePage = SheetNoteSummary & { document: JSONContent }
export const attemptPageSize = 10

export const emptyNoteDocument: JSONContent = { type: "doc", content: [{ type: "paragraph" }] }
export const screenshotColumns = "id,object_name,label"
export const privateNoteImagePath = /^\/api\/note-images\/(?:sheet-)?[0-9a-f-]{36}\.(?:png|jpg|webp|gif)$/

export const practiceProblemFilter = "practice_number.not.is.null,sheet_group.not.is.null"
export const sheetProblemFilter = `${practiceProblemFilter},daily_date.not.is.null`

export const sheetNoteTarget = {
  problem: { table: "problems", filter: sheetProblemFilter, relation: "problem_id" },
  topic: { table: "patterns", filter: "practice_group.not.is.null", relation: "pattern_id" },
} as const

export function noteCodeBlocks(document: JSONContent): string[] {
  if (document.type === "codeBlock") {
    const code = document.content?.map((node) => node.text ?? "").join("") ?? ""
    return code.trim() ? [code] : []
  }
  return document.content?.flatMap(noteCodeBlocks) ?? []
}
