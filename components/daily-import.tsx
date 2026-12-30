"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ActionForm } from "@/components/action-form"
import { importDailyProblems } from "@/app/(vault)/daily/actions"
import { parseDailyProblems } from "@/lib/daily-coding"
import { problemDifficulties, type Difficulty } from "@/lib/problem-values"

export function DailyImport({ today }: { today: string }) {
  const [paste, setPaste] = useState("")
  const [ratings, setRatings] = useState<Record<string, Difficulty | null>>({})
  const router = useRouter()
  const { entries, error } = parseDailyProblems(paste)

  return <details className="panel p-4">
    <summary className="cursor-pointer font-semibold">Paste daily problems</summary>
    <div className="mt-4">
      <ActionForm action={async (previous, form) => {
        const result = await importDailyProblems(previous, form)
        if (result.href) {
          setPaste("")
          setRatings({})
          router.push(result.href)
        }
        return result
      }} submit="Save daily problems" disabled={!entries.length || Boolean(error)}>
        <label className="field">Date<input className="max-w-52" name="date" type="date" defaultValue={today} required /></label>
        <label className="field">Problems<textarea
          value={paste} onChange={(event) => setPaste(event.target.value)}
          placeholder="Problem title - https://leetcode.com/problems/…"
          rows={5} maxLength={12000}
        /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {entries.length > 0 && <ol className="divide-y rounded-lg border">
          {entries.map((entry, index) => <li key={entry.url} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 break-words text-sm font-medium">{index + 1}. {entry.title}</span>
            <select className="max-w-36" value={ratings[entry.url] ?? ""} aria-label={`Difficulty for ${entry.title}`} onChange={(event) => {
              const value = event.target.value as Difficulty | ""
              setRatings((current) => ({ ...current, [entry.url]: value || null }))
            }}>
              <option value="">Unrated</option>{problemDifficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
            </select>
          </li>)}
        </ol>}
        <input type="hidden" name="entries" value={JSON.stringify(entries.map((entry) => ({ ...entry, difficulty: ratings[entry.url] ?? null })))} />
      </ActionForm>
    </div>
  </details>
}
