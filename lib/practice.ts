import catalog from "./practice-catalog.json"
import type { Difficulty, ProblemStatus } from "./problems"
import { practiceProblemFilter } from "./sheet-notes"
import { rows, type Session } from "./data"

const first = new Map<string, number>()
export const practiceGroups = catalog.map((group) => ({
  number: group.number,
  name: group.name,
  entries: (group.rows as [number, string, Difficulty, string][]).map(([number, title, difficulty, url]) => {
    if (!first.has(title)) first.set(title, number)
    return { number, title, difficulty, url, canonical: first.get(title)! }
  }),
}))
export const practiceEntries = practiceGroups.flatMap(({ entries }) => entries)
export const practiceTotal = first.size
export const practiceNumbers = Array.from(first.values())
export const originalPracticeLinks = new Map(practiceEntries.filter((entry) => entry.number === entry.canonical).map((entry) => [entry.number, entry.url]))

export type PracticeProblem = {
  id: string
  practice_number: number | null
  sheet_group: number | null
  title: string
  url: string
  status: ProblemStatus
  difficulty: Difficulty
  felt_difficulty: Difficulty | null
  struggling: boolean
  next_revision: string | null
}

export async function practiceProgress(session: Session | null) {
  if (!session) return []
  const items: PracticeProblem[] = []
  for (let start = 0; ; start += 400) {
    const batch = rows<PracticeProblem>(await session.db.from("problems")
      .select("id,practice_number,sheet_group,title,url,status,difficulty,felt_difficulty,struggling,next_revision")
      .or(practiceProblemFilter).order("created_at").order("id").range(start, start + 399))
    items.push(...batch)
    if (batch.length < 400) return items
  }
}
