import { z } from "zod"
import { rows, type Session } from "@/lib/data"

export { problemDifficulties as difficulties, type Difficulty } from "./problem-values"
import { problemDifficulties as difficulties, type Difficulty } from "./problem-values"
export const statuses = ["Not Started", "Attempted", "Solved"] as const
export type ProblemStatus = typeof statuses[number]
export type ProblemListItem = {
  id: string; title: string; topic_id: string | null; difficulty: Difficulty; status: ProblemStatus;
  solved_date: string | null; created_at: string; url: string
}
export type Problem = ProblemListItem & {
  practice_number: number | null; felt_difficulty: Difficulty | null; struggling: boolean;
  approach: string; code: string; time_complexity: string; space_complexity: string; mistakes: string; personal_notes: string
}
export const problemColumns = "id,title,topic_id,difficulty,status,solved_date,created_at,url"
export const sorts = ["newest", "title", "solved", "difficulty"] as const
export const pageSize = 20

export function dayInZone(zone = "UTC", now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}
export function offsetDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}
export function searchTerm(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 120) : ""
}
export function likeLiteral(value: string) {
  return value.replace(/[\\%_]/g, "\\$&")
}
export async function problemOptions(session: Session | null) {
  if (!session) return []
  const found: { id: string; title: string }[] = []
  for (let start = 0; ; start += 500) {
    const batch = rows<{ id: string; title: string }>(await session.db.from("problems").select("id,title").order("title").order("id").range(start, start + 499))
    found.push(...batch)
    if (batch.length < 500) return found
  }
}
export function parseProblemFilters(input: Record<string, string | string[] | undefined>) {
  const page = typeof input.page === "string" ? Number(input.page) : 1
  return {
    q: searchTerm(input.q),
    pattern: z.uuid().safeParse(input.pattern).data ?? "",
    topic: z.uuid().safeParse(input.topic).data ?? "",
    difficulty: z.enum(difficulties).safeParse(input.difficulty).data ?? "",
    status: z.enum(statuses).safeParse(input.status).data ?? "",
    sort: z.enum(sorts).safeParse(input.sort).data ?? "newest",
    due: input.due === "1",
    recent: input.recent === "1",
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 100000) : 1,
  }
}
