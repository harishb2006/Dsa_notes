"use server"

import { revalidatePath } from "next/cache"
import { redirect, unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, optionalId, uuid, type ActionResult } from "@/lib/mutations"
import { patternFields } from "@/lib/patterns"

export async function savePattern(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const name = z.string().min(1, "Enter a pattern name.").max(120).parse(field(form, "name"))
    const details = Object.fromEntries(patternFields.map(([key]) => [key, z.string().max(key === "python_template" ? 25000 : 10000).parse(field(form, key))]))
    const result = await db.rpc("write_pattern", {
      pattern: optionalId.parse(field(form, "id")),
      fields: { name, ...details },
      topic_ids: z.array(uuid).max(250).parse(form.getAll("topic_ids")),
    })
    checked(result)
    revalidatePath("/", "layout")
    redirect(`/patterns/${result.data}`)
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function deletePattern(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    checked(await db.from("patterns").delete().eq("id", uuid.parse(form.get("id"))).select("id").single())
    revalidatePath("/", "layout")
    redirect("/patterns")
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function updateProblemPatterns(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    checked(await db.rpc("set_problem_patterns", {
      problem: uuid.parse(form.get("problem_id")),
      pattern_ids: z.array(uuid).max(250).parse(form.getAll("pattern_ids")),
    }))
    revalidatePath("/", "layout")
    return { success: "Patterns updated." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function savePatternNotes(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = uuid.parse(form.get("id"))
    const payload = {
      revision_notes: z.string().max(10000).parse(field(form, "revision_notes")),
      revision_code: z.string().max(30000).parse(field(form, "revision_code")),
      struggle_points: z.string().max(10000).parse(field(form, "struggle_points")),
    }
    checked(await db.from("patterns").update(payload).eq("id", id).select("id").single())
    revalidatePath("/", "layout")
    return { success: "Pattern notes saved." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
