import { cache } from "react"
import type { JSONContent } from "@tiptap/react"
import { workspace } from "@/lib/supabase/server"

export type Topic = { id: string; name: string; description: string; parent_id: string | null; position: number; learning: boolean }
export type Note = { id: string; topic_id: string | null; title: string; content: JSONContent; created_at: string; updated_at: string }
export type QuickNote = { id: string; topic_id: string | null; problem_id?: string | null; content: string; created_at: string; updated_at: string }
export type Profile = { display_name: string; theme: "light" | "dark" | "system"; default_language: string; revision_intervals: number[]; time_zone: string }
export type Session = NonNullable<Awaited<ReturnType<typeof workspace>>>

export function rows<T>({ data, error }: { data: unknown; error: unknown }): T[] {
  if (error) throw new Error("Could not load your workspace records.", { cause: error })
  return (data ?? []) as T[]
}

export function record<T>({ data, error }: { data: unknown; error: unknown }): T | null {
  if (error) throw new Error("Could not load the requested record.", { cause: error })
  return data as T | null
}

export async function allTopics(session: Session | null) {
  if (!session) return []
  return rows<Topic>(await session.db.from("topics").select().order("position").order("id"))
}

export const getProfile = cache(async (session: Session | null) => {
  if (!session) return null
  return record<Profile>(await session.db.from("profiles").select().eq("id", session.owner).maybeSingle())
})

export function formatDate(value: string, zone = "UTC") {
  const timestamp = value.length === 10 ? `${value}T12:00:00Z` : value
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: value.length === 10 ? "UTC" : zone }).format(new Date(timestamp))
}
