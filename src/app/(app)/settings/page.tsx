"use client"

import { useEffect, useState } from "react"

import { fetchSettings } from "@/components/settings/client"
import { SettingsForm } from "@/components/settings/settings-form"
import { Skeleton } from "@/components/ui/skeleton"
import type { PublicSettings } from "@/lib/store/types"

type LoadState = { status: "loading" } | { status: "ready"; settings: PublicSettings } | { status: "error" }

export default function SettingsPage() {
  const [state, setState] = useState<LoadState>({ status: "loading" })

  useEffect(() => {
    let active = true
    fetchSettings().then(
      (settings) => {
        if (active) setState({ status: "ready", settings })
      },
      () => {
        if (active) setState({ status: "error" })
      },
    )
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold">Settings</h1>
      {state.status === "ready" ? (
        <SettingsForm initial={state.settings} />
      ) : state.status === "error" ? (
        <p role="alert" className="text-destructive text-sm">
          Could not load settings. Refresh the page to try again.
        </p>
      ) : (
        <div className="max-w-2xl space-y-2">
          <span role="status" className="sr-only">
            Loading settings
          </span>
          <Skeleton className="h-96 w-full" aria-hidden />
        </div>
      )}
    </div>
  )
}
