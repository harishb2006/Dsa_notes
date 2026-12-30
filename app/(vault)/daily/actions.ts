"use server"

import { revalidatePath } from "next/cache"
import { unstable_rethrow } from "next/navigation"
import { z } from "zod"
import { dailyEntrySchema, normalizeDailyUrl } from "@/lib/daily-coding"
import { actionError, checked, field, type ActionResult } from "@/lib/mutations"
import { authenticated } from "@/lib/supabase/server"

export async function importDailyProblems(_: ActionResult, form: FormData): Promise<ActionResult & { href?: string }> {
  try {
    const { db } = await authenticated()
    const date = z.iso.date().parse(field(form, "date"))
    const entries = z.array(dailyEntrySchema).min(1).max(4).parse(JSON.parse(field(form, "entries")))
      .map((entry) => ({ ...entry, url: normalizeDailyUrl(entry.url) }))
    if (new Set(entries.map((entry) => entry.url)).size !== entries.length) return { error: "Remove the repeated link in this batch." }
    const result = await db.rpc("import_daily_problems", { for_day: date, entries })
    if (result.error?.message === "This date already has four problems.") return { error: result.error.message }
    checked(result)
    revalidatePath("/daily")
    return { success: "Daily problems saved.", href: `/daily#daily-${date}` }
  } catch (error) { unstable_rethrow(error); return actionError(error) }
}
