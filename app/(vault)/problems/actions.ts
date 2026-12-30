"use server"

import { revalidatePath } from "next/cache"
import { redirect, unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, optionalId, uuid, type ActionResult } from "@/lib/mutations"
import { dayInZone, difficulties, statuses } from "@/lib/problems"
import { getProfile } from "@/lib/data"

export async function saveProblem(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const session = await authenticated()
    const { db } = session
    const id = field(form, "id")
    const status = z.enum(statuses).parse(field(form, "status"))
    const profile = await getProfile(session)
    const today = dayInZone(profile?.time_zone)
    const date = field(form, "solved_date")
    const text = (name: string, max: number) => z.string().max(max).parse(field(form, name))
    const url = text("url", 2048)
    if (url && !z.url({ protocol: /^https?$/ }).safeParse(url).success) return { error: "Enter an http or https problem URL." }
    if (date && (!z.iso.date().safeParse(date).success || date > today)) return { error: "Choose a solved date up to today." }
    const payload = {
      title: z.string().min(1, "Enter a problem title.").max(160).parse(field(form, "title")),
      url, topic_id: optionalId.parse(field(form, "topic_id")),
      difficulty: z.enum(difficulties).parse(field(form, "difficulty")), status,
      solved_date: status === "Solved" ? date || today : null,
      approach: text("approach", 30000), code: text("code", 30000),
      time_complexity: text("time_complexity", 200), space_complexity: text("space_complexity", 200),
      ...(!id && { mistakes: text("mistakes", 10000), personal_notes: text("personal_notes", 10000) }),
    }
    const result = await (id ? db.from("problems").update(payload).eq("id", uuid.parse(id)) : db.from("problems").insert(payload)).select("id").single()
    checked(result)
    revalidatePath("/", "layout")
    redirect(`/problems/${result.data!.id}`)
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function deleteProblem(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    checked(await db.from("problems").delete().eq("id", uuid.parse(form.get("id"))).select("id").single())
    revalidatePath("/", "layout")
    redirect("/problems")
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function linkNote(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const note_id = uuid.parse(form.get("note_id"))
    const problem_id = uuid.parse(form.get("problem_id"))
    if (field(form, "operation") === "remove") {
      checked(await db.from("note_problem_links").delete().eq("note_id", note_id).eq("problem_id", problem_id))
    } else {
      const { error } = await db.from("note_problem_links").insert({ note_id, problem_id })
      if (error?.code !== "23505") checked({ error })
    }
    revalidatePath(`/problems/${problem_id}`)
    revalidatePath(`/notes/${note_id}`)
    return { success: "Note links updated." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function updateProblemPractice(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = uuid.parse(form.get("id"))
    const value = z.enum(["true", "false"]).parse(form.get("value")) === "true"
    const change = z.enum(["complete", "struggling"]).parse(form.get("change"))
    if (change === "complete") {
      checked(await db.rpc("set_problem_completion", { problem: id, complete: value }))
    } else {
      checked(await db.from("problems").update({ struggling: value }).eq("id", id).select("id").single())
    }
    revalidatePath("/", "layout")
    return {}
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function saveProblemNotes(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = uuid.parse(form.get("id"))
    const felt = field(form, "felt_difficulty")
    const payload = {
      personal_notes: z.string().max(10000).parse(field(form, "personal_notes")),
      mistakes: z.string().max(10000).parse(field(form, "mistakes")),
      felt_difficulty: felt ? z.enum(difficulties).parse(felt) : null,
    }
    checked(await db.from("problems").update(payload).eq("id", id).select("id").single())
    revalidatePath("/", "layout")
    return { success: "Problem notes saved." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
