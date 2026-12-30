import type { Metadata } from "next"
import "@fontsource-variable/inter"
import "@fontsource-variable/manrope"
import "./globals.css"
import { Theme } from "@/components/theme"

export const metadata: Metadata = {
  title: { default: "DSA Vault", template: "%s · DSA Vault" },
  description: "A personal workspace for data structures, algorithms, and interview preparation.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" suppressHydrationWarning><body><Theme>{children}</Theme></body></html>
}
