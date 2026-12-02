"use client"

import Link from "next/link"
import { useState } from "react"
import { ChevronDown, Settings2 } from "lucide-react"
import { activateProfile, fetchProfiles, type ProfileList } from "@/components/common/api"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useFetchOnMount } from "@/hooks/use-fetch-on-mount"

export function ProfileSwitcher() {
  const [list, setList] = useState<ProfileList | null>(null)
  const [error, setError] = useState<string | null>(null)
  useFetchOnMount(fetchProfiles, {
    onSuccess: setList,
    onError: () => setError("Could not load profiles."),
  })

  const active = list?.profiles.find((profile) => profile.id === list.activeProfileId)

  async function choose(id: string) {
    setError(null)
    try {
      await activateProfile(id)
      setList((previous) => previous && { ...previous, activeProfileId: id })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change the profile.")
    }
  }

  if (!list || !active) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button variant="outline" disabled className="h-auto w-56 max-w-full py-1.5">
          {error ? "Profiles unavailable" : "Loading profiles…"}
        </Button>
        {error && <p role="alert" className="text-destructive text-xs">{error}</p>}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-8 w-56 max-w-full justify-start gap-2 px-2.5 py-0 text-left">
            <span
              aria-hidden
              className={`size-2 shrink-0 rounded-full ${active.hasApiKey ? "bg-emerald-500" : "bg-muted-foreground"}`}
            />
            <span className="flex min-w-0 flex-1 flex-col leading-none">
              <span className="truncate text-xs font-medium">{active.name}</span>
              <span className="text-muted-foreground truncate text-[11px]">{active.model}</span>
            </span>
            <span className="sr-only">{active.hasApiKey ? "Ready" : "No API key saved"}</span>
            <ChevronDown aria-hidden className="size-3.5 shrink-0 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel>Endpoint profile</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={list.activeProfileId} onValueChange={choose}>
            {list.profiles.map((profile) => (
              <DropdownMenuRadioItem key={profile.id} value={profile.id} className="items-start">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{profile.name}</span>
                  <span className="text-muted-foreground truncate text-xs">{profile.model}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings2 aria-hidden />
              Manage profiles
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && <p role="alert" className="text-destructive text-xs">{error}</p>}
    </div>
  )
}
