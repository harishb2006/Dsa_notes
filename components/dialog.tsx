"use client"

import { Dialog as Primitive } from "radix-ui"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"

export function Dialog({ trigger, title, description, children, open, onOpenChange, onCloseAutoFocus, fullScreen = false }: {
  trigger?: React.ReactNode; title: string; description?: string; children: React.ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; onCloseAutoFocus?: (event: Event) => void; fullScreen?: boolean
}) {
  return <Primitive.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>}
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
      <Primitive.Content onCloseAutoFocus={onCloseAutoFocus} {...(!description ? { "aria-describedby": undefined } : {})} className={fullScreen
        ? "panel notebook-screen fixed inset-0 z-50 flex h-dvh w-full flex-col rounded-none border-0"
        : "panel fixed top-1/2 left-1/2 z-50 max-h-[90svh] w-[calc(100%-2rem)] max-w-lg -translate-1/2 overflow-y-auto p-4 sm:p-6"}>
        <div className={fullScreen ? "flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 sm:px-7" : "mb-4 flex items-start justify-between gap-4"}>
          <div><Primitive.Title asChild><h2>{title}</h2></Primitive.Title>{description && <Primitive.Description className="mt-1 text-sm text-muted-foreground">{description}</Primitive.Description>}</div>
          <Primitive.Close asChild><Button aria-label="Close" size="icon" variant="ghost"><X /></Button></Primitive.Close>
        </div>
        {fullScreen ? <div className="notebook-screen-body">{children}</div> : children}
      </Primitive.Content>
    </Primitive.Portal>
  </Primitive.Root>
}
