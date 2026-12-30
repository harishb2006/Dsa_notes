import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token_hash")
  const code = request.nextUrl.searchParams.get("code")
  const destination = new URL("/login?confirmation=failed", request.url)
  if (token || code) {
    const db = await createClient()
    const { error } = token
      ? await db.auth.verifyOtp({ token_hash: token, type: "email" })
      : await db.auth.exchangeCodeForSession(code!)
    if (!error) return NextResponse.redirect(new URL("/", request.url))
  }
  return NextResponse.redirect(destination)
}
