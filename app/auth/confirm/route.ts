import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { authSiteOrigin } from "@/lib/supabase/auth-site"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const token = params.get("token_hash")
  const code = params.get("code")
  const providerError = params.get("error") || params.get("error_code")
  const origin = authSiteOrigin() ?? request.nextUrl.origin
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, origin), {
    headers: { "Cache-Control": "private, no-store" },
  })

  if (providerError) return redirectTo(providerError === "access_denied" ? "/login?google=canceled" : "/login?google=failed")

  if (token || code) {
    try {
      const db = await createClient()
      const { error } = code
        ? await db.auth.exchangeCodeForSession(code)
        : await db.auth.verifyOtp({ token_hash: token!, type: "email" })
      if (!error) return redirectTo("/sheet")
    } catch {
      // The sign-in page provides a retry when the session cannot be opened.
    }
  }
  return redirectTo(code ? "/login?google=failed" : "/login?confirmation=failed")
}
