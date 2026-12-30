import Link from "next/link"
import { ArrowUpRight, BookOpen, Box, Code2, FileText, Search, StickyNote } from "lucide-react"
import { workspace } from "@/lib/supabase/server"
import { rows } from "@/lib/data"
import { pageSize, searchTerm } from "@/lib/problems"
import { ConnectNotice, Empty, PageHeading, Section } from "@/components/workspace-ui"
import { Pagination } from "@/components/problem-ui"
import { Button } from "@/components/ui/button"

const categories = {
  topics: { label: "Topics", href: "/topics", icon: BookOpen },
  notes: { label: "Learning notes", href: "/notes", icon: FileText },
  quick: { label: "Quick notes", href: "/quick-notes", icon: StickyNote },
  problems: { label: "Problems", href: "/problems", icon: Code2 },
  patterns: { label: "Patterns", href: "/patterns", icon: Box },
}
type Kind = keyof typeof categories
type Result = { id: string; kind: Kind; title: string; snippet: string; total: number }

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; page?: string }> }) {
  const { q, type, page } = await searchParams
  const term = searchTerm(q)
  const category = typeof type === "string" && Object.hasOwn(categories, type) ? type as Kind : ""
  const currentPage = /^\d{1,5}$/.test(page ?? "") ? Math.max(1, Number(page)) : 1
  const session = await workspace()
  const results = session && (term || category) ? rows<Result>(await session.db.rpc("search_vault", {
    term, category, skip: (currentPage - 1) * pageSize, take: pageSize,
  })) : []
  const total = Number(results[0]?.total ?? 0)
  return <>
    <PageHeading title="Search" description="Find topics, notes, problems, and patterns across your vault." />
    {!session && <ConnectNotice />}
    <form className="panel mb-5 flex flex-wrap items-end gap-3 p-4" action="/search" role="search">
      <label className="field min-w-48 flex-1">Search vault<input type="search" name="q" placeholder="Search titles, concepts, or approaches…" defaultValue={term} maxLength={120} autoFocus /></label>
      <label className="field grow sm:grow-0">Type<select name="type" defaultValue={category}><option value="">Everything</option>
        {Object.entries(categories).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
      </select></label>
      <Button type="submit"><Search /> Search</Button>
    </form>
    <Section title={term ? `Results for “${term}”` : category ? categories[category].label : "Search results"} action={term || category ? <span className="text-xs text-muted-foreground">{total} results</span> : undefined}>
      {results.length ? results.map((result) => {
        const { label, href, icon: Icon } = categories[result.kind]
        return <Link key={`${result.kind}-${result.id}`} className="list-row items-center" href={`${href}/${result.id}`}>
          <span className="flex min-w-0 items-start gap-3"><span className="empty-icon shrink-0"><Icon size={17} /></span><span className="min-w-0"><small className="block text-xs text-muted-foreground">{label}</small>
            <strong className="block break-words">{result.title || "Quick note"}</strong>{result.snippet && result.snippet !== result.title && <p className="line-clamp-2 break-words text-xs text-muted-foreground">{result.snippet}</p>}
          </span></span>
          <ArrowUpRight size={16} className="shrink-0 text-muted-foreground" />
        </Link>
      }) : <Empty icon={<Search size={19} />} title={term || category ? "No matching records" : "What are you looking for?"} description={term || category ? "Try a different term or broaden the type filter." : "Search by a topic name, keyword, or problem title."} />}
      <Pagination size={pageSize} page={currentPage} total={total} href={(next) => `/search?${new URLSearchParams({ q: term, type: category, page: String(next) })}`} />
    </Section>
  </>
}
