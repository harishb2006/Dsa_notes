import type { ProblemListItem } from "@/lib/problems"

export const outcomes = ["Remembered", "Needed some help", "Could not solve"] as const
export const revisionViews = [
  ["today", "Due today"], ["overdue", "Overdue"], ["struggling", "Struggling"], ["upcoming", "Upcoming"], ["completed", "Recently completed"],
] as const
export type Revision = {
  id: string; problem_id: string; outcome: typeof outcomes[number]; revised_on: string; next_revision: string; created_at: string
}
export type RevisionProblem = ProblemListItem & { next_revision: string | null; last_revised: string | null; struggling?: boolean }
