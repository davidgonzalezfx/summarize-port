import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { NAV } from "@/components/shell/nav"

/** How long after "g" the next key still navigates. */
const G_SEQUENCE_MS = 800

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))

const isInPopup = (el: EventTarget | null) =>
  el instanceof Element &&
  el.closest('[role="listbox"], [role="menu"], [role="combobox"], [data-slot="select-content"]') !== null

/** "g" followed by a nav key within G_SEQUENCE_MS opens that page. Ignored while typing or in popups. */
export function useGoShortcuts(): void {
  const router = useRouter()

  useEffect(() => {
    let gPressedAt = 0
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || isInPopup(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === "g") {
        gPressedAt = Date.now()
        return
      }
      if (Date.now() - gPressedAt < G_SEQUENCE_MS) {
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
}
