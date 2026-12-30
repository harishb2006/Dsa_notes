export const problemDifficulties = ["Easy", "Medium", "Hard"] as const
export type Difficulty = typeof problemDifficulties[number]
