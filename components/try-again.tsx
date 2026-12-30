"use client"

import { useState, useTransition } from "react"
import { Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Section, Empty } from "@/components/workspace-ui"
import { revealSolution } from "@/app/(vault)/revision/actions"

export function TryAgain({ id }: { id: string }) {
  const [solution, setSolution] = useState<Awaited<ReturnType<typeof revealSolution>>["solution"]>()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const details = solution ? [
    ["Approach", solution.approach], ["Code", solution.code], ["Time complexity", solution.time_complexity],
    ["Space complexity", solution.space_complexity], ["Mistakes", solution.mistakes], ["Personal notes", solution.personal_notes],
  ].filter(([, text]) => text) : []
  return <Section title="Saved solution">
    {!solution ? <Empty title="Try solving it from memory" description="Reveal your previous approach after you’ve made an attempt." icon={<Eye size={19} />} action={
      <Button type="button" variant="outline" disabled={pending} onClick={() => start(async () => {
        try {
          const result = await revealSolution(id)
          setSolution(result.solution)
          setError(result.error ?? "")
        } catch { setError("Could not load the saved solution. Try again.") }
      })}><Eye /> {pending ? "Loading…" : "Reveal solution"}</Button>
    } /> : details.length ? <div className="grid gap-5 p-5">{details.map(([label, text]) => <div key={label} className="min-w-0"><h3 className="mb-2">{label}</h3>
      {label === "Code" ? <pre className="code"><code>{text}</code></pre> : <p className="whitespace-pre-wrap break-words">{text}</p>}
    </div>)}</div> : <Empty title="No solution details saved" />}
    {error && <p role="alert" className="px-5 pb-4 text-sm text-destructive">{error}</p>}
  </Section>
}
