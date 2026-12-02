"use client"

import { usePathname } from "next/navigation"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { NAV, isActive } from "@/components/shell/nav"

export function Topbar() {
  const pathname = usePathname()
  const current = NAV.find((n) => isActive(pathname, n.href))
  return (
    <header className="bg-background/95 sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b px-3 backdrop-blur">
      <SidebarTrigger aria-label="Toggle sidebar (Ctrl/⌘+B)" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <span className="truncate text-sm font-medium">{current?.label ?? "Summarize"}</span>
    </header>
  )
}
