import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { parseEnv } from "node:util"
import { createClient } from "@supabase/supabase-js"

const cli = process.env.SUPABASE_CLI || "npx"
const args = [...(cli === "npx" ? ["--yes", "supabase"] : []), "status", "-o", "env"]
const status = parseEnv(execFileSync(cli, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }))
const url = status.API_URL
const secret = status.SECRET_KEY || status.SERVICE_ROLE_KEY
const key = status.PUBLISHABLE_KEY || status.ANON_KEY
if (!url || !secret || !key || !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(url)) {
  throw new Error("Start the local Supabase stack first.")
}

const path = ".env.local"
const previous = existsSync(path) ? readFileSync(path, "utf8") : ""
const saved = parseEnv(previous)
if (saved.NEXT_PUBLIC_SUPABASE_URL && !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/.test(saved.NEXT_PUBLIC_SUPABASE_URL)) {
  throw new Error("The current .env.local points to a hosted project. Save that configuration before switching to local mode.")
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
let owner = process.env.DSA_LOCAL_OWNER_ID || saved.DSA_LOCAL_OWNER_ID
if (owner) {
  const { data, error } = await admin.auth.admin.getUserById(owner)
  if (error || !data.user?.email) throw new Error("The configured owner does not exist in this local stack.")
} else {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 2 })
  if (error) throw new Error("Could not read the local workspace accounts.")
  if (data.users.length > 1) throw new Error("Several local accounts exist. Set DSA_LOCAL_OWNER_ID to the desired user ID from Supabase Studio.")
  if (data.users.length === 1) {
    owner = data.users[0].id
  } else {
    const created = await admin.auth.admin.createUser({ email: "vault-owner@example.com", email_confirm: true })
    if (created.error || !created.data.user) throw new Error("Could not create the internal local workspace owner.")
    owner = created.data.user.id
  }
}

const config = {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  NEXT_PUBLIC_SITE_URL: saved.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  DSA_LOCAL_OWNER_ID: owner,
  DSA_LOCAL_SUPABASE_SECRET: secret,
}
const unrelated = previous.split(/\r?\n/).filter((line) => !Object.keys(config).includes(line.split("=")[0].trim())).join("\n").trim()
writeFileSync(path, [unrelated, ...Object.entries(config).map(([name, value]) => `${name}=${JSON.stringify(value)}`)].filter(Boolean).join("\n") + "\n", { mode: 0o600 })
console.log("Local personal workspace configured. Open http://localhost:3000/sheet after starting the app.")
