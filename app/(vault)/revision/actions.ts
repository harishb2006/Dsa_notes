"use server"

import { revalidatePath } from "next/cache"
import { redirect, unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, uuid, type ActionResult } from "@/lib/mutations"
import type { Problem } from "@/lib/problems"
import { outcomes } from "@/lib/revisions"

export async function recordRevision(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    checked(await db.rpc("record_revision", {
      problem: uuid.parse(form.get("id")),
      result: z.enum(outcomes).parse(field(form, "outcome")),
      attempt: uuid.parse(form.get("attempt")),
    }))
    revalidatePath("/", "layout")
    redirect("/revision?view=completed")
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function reschedule(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const date = field(form, "date")
    if (!date && form.get("pause") !== "on") return { error: "Select a date or pause the schedule." }
    checked(await db.rpc("change_revision_date", {
      problem: uuid.parse(form.get("id")),
      next_day: form.get("pause") === "on" ? null : z.iso.date().parse(date),
    }))
    revalidatePath("/", "layout")
    return { success: "Revision schedule updated." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function revealSolution(id: string): Promise<{ solution?: Pick<Problem, "approach" | "code" | "time_complexity" | "space_complexity" | "mistakes" | "personal_notes">; error?: string }> {
  try {
    const { db } = await authenticated()
    const result = await db.from("problems").select("approach,code,time_complexity,space_complexity,mistakes,personal_notes").eq("id", uuid.parse(id)).maybeSingle()
    checked(result)
    if (!result.data) return { error: "This problem is unavailable." }
    return { solution: result.data }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
