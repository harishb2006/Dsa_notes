"use client"

import { useEffect, useState, useTransition } from "react"
import { ThemeProvider, useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"
import { Button } from "./ui/button"
import { updateTheme } from "@/app/(vault)/settings/actions"

export function Theme({ children }: { children: React.ReactNode }) {
  return <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}</ThemeProvider>
}

export function ThemeToggle({ connected, saved }: { connected: boolean; saved?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  useEffect(() => { if (saved) setTheme(saved) }, [saved, setTheme])
  return <div className="relative">
    <Button variant="ghost" size="icon" type="button" disabled={pending} aria-label="Toggle theme" title="Toggle theme" onClick={() => {
      const next = resolvedTheme === "dark" ? "light" : "dark"
      setTheme(next)
      if (connected) start(async () => {
        try { setError((await updateTheme(next)).error ?? "") }
        catch { setError("Could not save your theme preference.") }
      })
    }}>
      <Sun className="dark:hidden" /><Moon className="hidden dark:block" />
    </Button>
    {error && <div role="status" className="panel absolute top-10 right-0 z-10 w-44 p-2 text-xs text-destructive">{error}</div>}
  </div>
}

export function ThemePreference() {
  const { theme, setTheme } = useTheme()
  return <label className="field">Theme<select value={theme ?? "system"} onChange={(event) => setTheme(event.target.value)}>
    <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
  </select></label>
}
