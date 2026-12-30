import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { supabaseConfig } from "@/lib/supabase/config"
import { allowsLocalRequest, localVaultConfigured } from "@/lib/supabase/local-config"

export async function proxy(request: NextRequest) {
  if (localVaultConfigured) {
    if (!allowsLocalRequest(request.headers)) return new NextResponse(null, { status: 403 })
    if (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/auth/confirm") {
      return NextResponse.redirect(new URL("/sheet", request.url))
    }
    return NextResponse.next({ headers: { "Cache-Control": "private, no-store" } })
  }
  let response = NextResponse.next({ request })
  if (!supabaseConfig) return response

  const supabase = createServerClient(supabaseConfig.url, supabaseConfig.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values, headers) => {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of values) response.cookies.set(name, value, options)
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value)
        response.headers.set("Cache-Control", "private, no-store")
      },
    },
  })

  await supabase.auth.getClaims()
  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
