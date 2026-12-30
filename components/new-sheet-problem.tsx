"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { addSheetProblem } from "@/app/(vault)/sheet/actions"
import { ActionForm } from "@/components/action-form"
import { Dialog } from "@/components/dialog"
import { Field } from "@/components/fields"
import { Button } from "@/components/ui/button"
import { problemDifficulties } from "@/lib/problem-values"

export function NewSheetProblem({ groups, selected }: { groups: { number: number; name: string }[]; selected?: number }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  return <Dialog title="New problem" open={open} onOpenChange={setOpen} trigger={<Button type="button"><Plus /> New problem</Button>}>
    <ActionForm action={async (previous, form) => {
      const result = await addSheetProblem(previous, form)
      if (result.href) {
        setOpen(false)
        router.push(result.href)
      }
      return result
    }} submit="Add problem">
      <Field label="Title" name="title" required maxLength={160} />
      <label className="field">Topic
        <select name="group" aria-label="Topic" required defaultValue={selected ?? ""}>
          <option value="" disabled>Choose a topic</option>
          {groups.map((group) => <option key={group.number} value={group.number}>{group.name}</option>)}
        </select>
      </label>
      <label className="field">Difficulty
        <select name="difficulty" aria-label="Difficulty" defaultValue="Medium">
          {problemDifficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
        </select>
      </label>
      <Field label="Problem link (optional)" name="url" type="url" maxLength={2048} />
    </ActionForm>
  </Dialog>
}
