"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { Code2, LogOut, Search } from "lucide-react"
import { signOut } from "@/app/login/actions"
import { Button } from "./ui/button"
import { ThemeToggle } from "./theme"

function focusSheetSearch() {
  const search = document.getElementById("sheet-search")
  search?.focus()
  search?.scrollIntoView({ block: "nearest" })
}

export function Shell({ children, email, connected, personal, theme, displayName }: { children: React.ReactNode; email: string; connected: boolean; personal?: boolean; theme?: string; displayName?: string }) {
  const daily = usePathname() === "/daily"
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        focusSheetSearch()
      }
    }
    if (daily) return
    document.addEventListener("keydown", shortcut)
    return () => document.removeEventListener("keydown", shortcut)
  }, [daily])

  return <div className="shell">
    <a className="skip" href="#content">Skip to content</a>
    <header className="topbar sheet-topbar">
      <Link href="/sheet" className="brand">
        <span><Code2 size={20} /></span><div>DSA Vault</div>
      </Link>
      <nav className="sheet-tabs" aria-label="Sheets">
        <Button asChild size="sm" variant={daily ? "ghost" : "outline"}><Link href="/sheet" aria-current={!daily ? "page" : undefined}>Practice Sheet</Link></Button>
        <Button asChild size="sm" variant={daily ? "outline" : "ghost"}><Link href="/daily" aria-current={daily ? "page" : undefined}>Daily Coding Hours</Link></Button>
      </nav>
      <div className="flex items-center gap-2">
        {!daily && <Button type="button" size="icon" variant="ghost" aria-label="Find a problem" title="Find a problem" onClick={focusSheetSearch}><Search /></Button>}
        <ThemeToggle connected={connected} saved={theme} />
        {connected && !personal && <form action={signOut}>
          <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title={`Sign out of ${displayName || email}`}><LogOut /></Button>
        </form>}
      </div>
    </header>
    <main id="content" className="page sheet-main">{children}</main>
  </div>
}
