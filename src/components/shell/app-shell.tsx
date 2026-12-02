"use client"

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { Topbar } from "@/components/shell/topbar"
import { useGoShortcuts } from "@/hooks/use-go-shortcuts"

export function AppShell({ children }: { children: React.ReactNode }) {
  useGoShortcuts()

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
