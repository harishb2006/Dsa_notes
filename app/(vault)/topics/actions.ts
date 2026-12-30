"use server"

import { revalidatePath } from "next/cache"
import { redirect, unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, optionalId, uuid, type ActionResult } from "@/lib/mutations"
import { getProfile } from "@/lib/data"
import { noteTemplate } from "@/lib/note-template"

export async function saveTopic(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = field(form, "id")
    const payload = {
      name: z.string().min(1, "Enter a topic name.").max(120).parse(field(form, "name")),
      description: z.string().max(8000).parse(field(form, "description")),
      parent_id: optionalId.parse(field(form, "parent_id")),
      learning: form.get("learning") === "on",
    }
    const result = await (id ? db.from("topics").update(payload).eq("id", uuid.parse(id)) : db.from("topics").insert(payload)).select("id").single()
    checked(result)
    revalidatePath("/", "layout")
    redirect(`/topics/${result.data!.id}`)
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function topicOperation(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const id = uuid.parse(form.get("id"))
    const operation = z.enum(["delete", "up", "down"]).parse(form.get("operation"))
    if (operation === "delete") {
      checked(await db.from("topics").delete().eq("id", id).select("id").single())
      revalidatePath("/", "layout")
      redirect("/topics")
    }
    checked(await db.rpc("move_topic", { topic: id, direction: operation === "up" ? -1 : 1 }))
    revalidatePath("/topics")
    return { success: "Topic reordered." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function createNote(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const session = await authenticated()
    const profile = await getProfile(session)
    const topic = optionalId.parse(field(form, "topic_id"))
    const result = await session.db.from("notes").insert({
      topic_id: topic, content: noteTemplate(field(form, "style") === "structured", profile?.default_language),
    }).select("id").single()
    checked(result)
    revalidatePath("/", "layout")
    redirect(`/notes/${result.data!.id}`)
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function createQuickNote(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const result = await db.from("quick_notes").insert({
      content: z.string().min(1, "Write a quick note first.").max(20000).parse(field(form, "content")),
      problem_id: optionalId.parse(field(form, "problem_id")),
      topic_id: optionalId.parse(field(form, "topic_id")),
    }).select("id").single()
    checked(result)
    revalidatePath("/", "layout")
    return { success: "Quick note added." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function deleteNote(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const target = z.enum(["notes", "quick_notes"]).parse(form.get("target"))
    const result = await db.from(target).delete().eq("id", uuid.parse(form.get("id"))).select("topic_id").single()
    checked(result)
    revalidatePath("/", "layout")
    redirect(result.data?.topic_id ? `/topics/${result.data.topic_id}` : "/topics")
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function convertQuickNote(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db } = await authenticated()
    const result = await db.rpc("convert_quick_note", { quick_id: uuid.parse(form.get("id")) })
    checked(result)
    revalidatePath("/", "layout")
    redirect(`/notes/${result.data}`)
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
