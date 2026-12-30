"use server"

import { revalidatePath } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { authenticated } from "@/lib/supabase/server"
import { actionError, checked, field, type ActionResult } from "@/lib/mutations"

const themeValue = z.enum(["light", "dark", "system"])

export async function updatePreferences(_: ActionResult, form: FormData): Promise<ActionResult> {
  try {
    const { db, owner } = await authenticated()
    const zone = field(form, "time_zone")
    try { new Intl.DateTimeFormat("en", { timeZone: zone }).format() }
    catch { return { error: "Enter an IANA time zone such as Asia/Kolkata or UTC." } }
    const values = field(form, "revision_intervals").split(",").map((value) => Number(value.trim()))
    if (values.length > 12 || values.some((value, index) => !Number.isInteger(value) || value < 1 || value > 365 ||
      (index > 0 && value <= values[index - 1]))) {
      return { error: "Enter up to 12 increasing whole-day intervals between 1 and 365, separated by commas." }
    }
    const payload = {
      display_name: z.string().max(100).parse(field(form, "display_name")),
      default_language: z.string().regex(/^[a-z0-9+#-]{1,40}$/, "Enter a coding language such as python or typescript.").parse(field(form, "default_language").toLowerCase()),
      revision_intervals: values,
      theme: themeValue.parse(field(form, "theme")),
      time_zone: zone,
    }
    checked(await db.from("profiles").update(payload).eq("id", owner).select("id").single())
    revalidatePath("/", "layout")
    return { success: "Preferences saved." }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}

export async function updateTheme(theme: string): Promise<ActionResult> {
  try {
    const { db, owner } = await authenticated()
    checked(await db.from("profiles").update({ theme: themeValue.parse(theme) }).eq("id", owner).select("id").single())
    revalidatePath("/", "layout")
    return {}
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
