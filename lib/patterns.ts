import { rows, type Session } from "@/lib/data"

export type PatternOption = { id: string; name: string }
export type Pattern = PatternOption & {
  explanation: string; clues: string; when_to_use: string; approach: string;
  python_template: string; complexity: string; mistakes: string;
  practice_group: number | null; revision_notes: string; revision_code: string; struggle_points: string
}

export async function patternOptions(session: Session | null) {
  if (!session) return []
  return rows<PatternOption>(await session.db.from("patterns").select("id,name").order("name"))
}

export const patternFields = [
  ["explanation", "Explanation"], ["clues", "Identification clues"], ["when_to_use", "When to use"],
  ["approach", "General approach"], ["python_template", "Python template"],
  ["complexity", "Complexity considerations"], ["mistakes", "Common mistakes"],
] as const
