const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i

export const localVaultConfigured = Boolean(process.env.DSA_LOCAL_OWNER_ID || process.env.DSA_LOCAL_SUPABASE_SECRET)

export function isLoopbackUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" && loopbackHost.test(url.host) && !url.username && !url.password
  } catch {
    return false
  }
}

export function allowsLocalRequest(headers: Headers) {
  const host = headers.get("host")
  if (!host || !loopbackHost.test(host)) return false
  const origin = headers.get("origin")
  return !origin || origin === `http://${host}`
}
