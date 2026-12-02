"use client"

import { Plus } from "lucide-react"
import { useCallback, useState } from "react"
import { toast } from "sonner"

import { activateProfile, deleteResource, fetchProfiles, type ProfileList } from "@/components/common/api"
import { ProfileCard } from "@/components/settings/profile-card"
import { ProfileDialog } from "@/components/settings/profile-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useFetchOnMount } from "@/hooks/use-fetch-on-mount"
import type { PublicProfile } from "@/lib/store/types"

export function ProfilesSection() {
  const [list, setList] = useState<ProfileList | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  /** Keeps the last edited profile after close, so the dialog does not change while it animates out. */
  const [dialog, setDialog] = useState<{ open: boolean; profile: PublicProfile | null }>({ open: false, profile: null })

  useFetchOnMount(fetchProfiles, {
    onSuccess: setList,
    onError: () => setLoadFailed(true),
  })

  const reload = useCallback(async () => {
    try {
      setList(await fetchProfiles())
    } catch {
      toast.error("Could not refresh profiles. Refresh the page.")
    }
  }, [])

  async function use(profile: PublicProfile) {
    try {
      await activateProfile(profile.id)
      toast.success(`Using ${profile.name} for new summaries and chats`)
      await reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the profile")
    }
  }

  async function remove(profile: PublicProfile) {
    await deleteResource(`/api/profiles/${encodeURIComponent(profile.id)}`)
    toast.success(`Deleted ${profile.name}`)
    await reload()
  }

  return (
    <>
    <Card className="max-w-2xl">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Endpoint profiles</CardTitle>
          <CardDescription>
            Each profile is one endpoint with its own key, model and prices. The active one is used for new summaries
            and chats.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ open: true, profile: null })}>
          <Plus aria-hidden />
          New profile
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {loadFailed ? (
          <p role="alert" className="text-destructive text-sm">
            Could not load profiles. Refresh the page to try again.
          </p>
        ) : list === null ? (
          <div className="space-y-2">
            <span role="status" className="sr-only">
              Loading profiles
            </span>
            <Skeleton className="h-32 w-full" aria-hidden />
          </div>
        ) : (
          list.profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              active={profile.id === list.activeProfileId}
              canDelete={list.profiles.length > 1}
              onUse={() => void use(profile)}
              onEdit={() => setDialog({ open: true, profile })}
              onDelete={() => remove(profile)}
            />
          ))
        )}
      </CardContent>
    </Card>

    <ProfileDialog
      profile={dialog.profile}
      open={dialog.open}
      onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      onSaved={(saved) => {
        toast.success(`Saved ${saved.name}`)
        void reload()
      }}
    />
    </>
  )
}
