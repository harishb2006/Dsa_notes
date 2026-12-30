"use client"

import { Button } from "@/components/ui/button"

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <section className="panel p-6"><h1>Couldn’t load this page</h1><p className="my-4 text-muted-foreground">Check your connection, then try again.</p><Button onClick={reset}>Try again</Button></section>
}
