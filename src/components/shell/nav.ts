import { FileText, Settings, Sparkles } from "lucide-react"

/** Primary navigation. `key` is the second key of the "g + key" shortcut. */
export const NAV = [
  { href: "/", label: "Summarize", icon: Sparkles, key: "s" },
  { href: "/raw", label: "Raw data", icon: FileText, key: "r" },
  { href: "/settings", label: "Settings", icon: Settings, key: "t" },
] as const

export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href))
