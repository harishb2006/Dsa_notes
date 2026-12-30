import { rows, type Note, type QuickNote, type Session, type Topic } from "@/lib/data"
import { difficulties, problemColumns, type ProblemListItem } from "@/lib/problems"
import type { RevisionProblem } from "@/lib/revisions"

export type Activity = { day: string; solved: number; captured: number; revised: number }
export async function dashboard(session: Session | null, today: string) {
  if (!session) return null
  const { db } = session
  const solvedCount = (difficulty?: string) => {
    let query = db.from("problems").select("id", { count: "exact", head: true }).eq("status", "Solved")
    if (difficulty) query = query.eq("difficulty", difficulty)
    return query
  }
  const [solved, easy, medium, hard, topics, due, overdue, learning, notes, quick, recent, activity, queue] = await Promise.all([
    solvedCount(), solvedCount(difficulties[0]), solvedCount(difficulties[1]), solvedCount(difficulties[2]),
    db.from("topics").select("id", { count: "exact", head: true }),
    db.from("problems").select("id", { count: "exact", head: true }).eq("next_revision", today),
    db.from("problems").select("id", { count: "exact", head: true }).lt("next_revision", today),
    db.from("topics").select().eq("learning", true).order("updated_at", { ascending: false }).limit(4),
    db.from("notes").select("id,title,updated_at,topic_id").order("updated_at", { ascending: false }).limit(4),
    db.from("quick_notes").select("id,content,updated_at,topic_id").order("updated_at", { ascending: false }).limit(4),
    db.from("problems").select(problemColumns).eq("status", "Solved").order("solved_date", { ascending: false }).order("updated_at", { ascending: false }).limit(4),
    db.rpc("weekly_activity"),
    db.from("problems").select(`${problemColumns},next_revision,last_revised,struggling`).lte("next_revision", today).order("next_revision").order("id").limit(3),
  ] as const)
  const count = (response: { count: number | null; error: unknown }) => {
    if (response.error) throw new Error("Could not load dashboard statistics.", { cause: response.error })
    return response.count ?? 0
  }
  return {
    solved: count(solved), easy: count(easy), medium: count(medium), hard: count(hard), topics: count(topics),
    due: count(due), overdue: count(overdue), learning: rows<Topic>(learning), notes: rows<Note>(notes),
    quick: rows<QuickNote>(quick), recent: rows<ProblemListItem>(recent), activity: rows<Activity>(activity), queue: rows<RevisionProblem>(queue),
  }
}
