import { NextResponse } from "next/server"
import { workspace } from "@/lib/supabase/server"

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const session = await workspace()
  const { file } = await params
  if (!session || !/^(?:sheet-)?[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(file)) return new Response(null, { status: 404 })
  const { data, error } = await session.db.storage.from("note-images").createSignedUrl(`${session.owner}/${file}`, 60)
  if (error || !data) return new Response(null, { status: 404 })
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store" } })
}
