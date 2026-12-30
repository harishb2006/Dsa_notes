import { z } from "zod"
import { problemDifficulties } from "./problem-values"

export const dailyEntrySchema = z.object({
  title: z.string().trim().min(1, "Each problem needs a title.").max(160),
  url: z.string().max(2048).pipe(z.url({ protocol: /^https?$/ }).refine((value) => /^https?:\/\//.test(value))),
  difficulty: z.enum(problemDifficulties).nullable(),
})
export type DailyEntry = z.infer<typeof dailyEntrySchema>

export function normalizeDailyUrl(value: string) {
  const url = new URL(value)
  url.pathname = url.pathname.replace(/\/+$/, "") || "/"
  url.hash = ""
  return url.toString()
}

export function parseDailyProblems(paste: string): { entries: DailyEntry[]; error?: string } {
  const lines = paste.split(/\r?\n/).map((line) => line.trim().replace(/\\$/, "").trim()).filter(Boolean)
  if (lines.length > 4) return { entries: [], error: "Paste up to four problem lines for one date." }
  const entries: DailyEntry[] = []
  for (const [index, raw] of lines.entries()) {
    const line = raw.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, "")
    const markdown = line.match(/^(.*)\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\s*$/i)
    const plain = line.match(/^(.*?)\s+(https?:\/\/\S+)\s*$/i)
    const prefix = markdown?.[1]?.trim().replace(/\s*[-–—:]\s*$/, "")
    const result = dailyEntrySchema.safeParse({
      title: (markdown ? prefix || markdown[2] : plain?.[1]?.replace(/\s*[-–—:]\s*$/, ""))?.trim(),
      url: markdown?.[3] ?? plain?.[2],
      difficulty: null,
    })
    if (!result.success) return { entries: [], error: `Line ${index + 1} needs a title and a valid problem link.` }
    const url = normalizeDailyUrl(result.data.url)
    if (entries.some((entry) => entry.url === url)) return { entries: [], error: `Line ${index + 1} repeats a link in this batch.` }
    entries.push({ ...result.data, url })
  }
  return { entries }
}

export function dailyHue(date: string) {
  const days = Math.floor(Date.parse(date) / 86_400_000)
  const position = ((days % 32) + 32) % 32
  return (position * 137.5) % 360
}
