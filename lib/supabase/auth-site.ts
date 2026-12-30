import { isLoopbackUrl } from "./local-config"

export function authSiteOrigin() {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (!site) return null
  try {
    const url = new URL(site)
    if (url.username || url.password || (url.protocol !== "https:" && !isLoopbackUrl(site))) return null
    return url.origin
  } catch {
    return null
  }
}
