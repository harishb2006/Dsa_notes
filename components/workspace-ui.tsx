import Link from "next/link"
import { ArrowLeft, FolderOpen, Plug } from "lucide-react"

export function PageHeading({ title, description, actions, back }: {
  title: string; description?: string; actions?: React.ReactNode; back?: { href: string; label: string }
}) {
  return <>
    {back && <Link className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary" href={back.href}><ArrowLeft size={15} />{back.label}</Link>}
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0"><h1 className="break-words">{title}</h1>{description && <p className="mt-2 max-w-2xl whitespace-pre-line text-muted-foreground">{description}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  </>
}

export function Empty({ title, description, icon, action }: { title: string; description?: string; icon?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="empty flex flex-col items-center px-4 py-8 text-center">
    <span className="empty-icon">{icon ?? <FolderOpen size={19} />}</span>
    <p className="mt-3 text-sm font-semibold">{title}</p>
    {description && <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
}

export function ConnectNotice() {
  return <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
    <Plug size={14} className="text-primary" /> Workspace preview. <Link href="/settings" className="font-semibold text-primary hover:underline">Connect Supabase</Link> to save your work.
  </div>
}

export function Section({ title, icon, action, children, className = "" }: {
  title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string
}) {
  return <section className={`panel min-w-0 ${className}`}>
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
      <h2 className="flex items-center gap-2.5">{icon}{title}</h2>{action}
    </header>
    {children}
  </section>
}
