"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { Topbar } from "@/components/shell/topbar"
import { NAV } from "@/components/shell/nav"

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))

const isInPopup = (el: EventTarget | null) =>
  el instanceof Element &&
  el.closest('[role="listbox"], [role="menu"], [role="combobox"], [data-slot="select-content"]') !== null

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()

  useEffect(() => {
    let gPressedAt = 0
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || isInPopup(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === "g") {
        gPressedAt = Date.now()
        return
      }
      if (Date.now() - gPressedAt < 800) {
        const item = NAV.find((n) => n.key === e.key)
        if (item) {
          e.preventDefault()
          router.push(item.href)
        }
        gPressedAt = 0
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [router])

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <a href="#main" className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0 overflow-hidden">
        <Topbar />
        <main id="main" className="relative flex min-h-0 flex-1 flex-col overflow-auto">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
