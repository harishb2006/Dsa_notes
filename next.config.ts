import type { NextConfig } from "next"

const config: NextConfig = {
  agentRules: false,
  async redirects() {
    return ["topics", "notes", "quick-notes", "problems", "patterns", "revision", "search", "settings"]
      .map((path) => ({ source: `/${path}/:rest*`, destination: "/sheet", permanent: false }))
  },
  experimental: { agentUpgrade: false },
}

export default config
