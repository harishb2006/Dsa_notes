import { z } from "zod"

export type ActionResult = { error?: string; success?: string }
export const uuid = z.uuid()
export const optionalId = z.union([z.literal("").transform(() => null), uuid])
export function field(form: FormData, key: string) {
  const value = form.get(key)
  return typeof value === "string" ? value.trim() : ""
}
export function checked(result: { error: { code?: string; message: string } | null }) {
  if (result.error) throw new MutationError(result.error.code === "23503"
    ? "A linked item was removed. Reload and try again."
    : result.error.message.startsWith("A topic cannot") ? result.error.message : "Could not save changes. Try again.")
}
export class MutationError extends Error {}
export function actionError(error: unknown): ActionResult {
  if (error instanceof z.ZodError) return { error: error.issues[0]?.message ?? "Check the form fields." }
  if (error instanceof MutationError) return { error: error.message }
  return { error: "Could not complete the request. Check your connection and try again." }
}
