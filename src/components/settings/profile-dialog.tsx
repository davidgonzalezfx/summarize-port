"use client"

import { ProfileForm } from "@/components/settings/profile-form"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { PublicProfile } from "@/lib/store/types"

export function ProfileDialog({
  profile,
  open,
  onOpenChange,
  onSaved,
}: {
  /** Null creates a new profile. */
  profile: PublicProfile | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (saved: PublicProfile) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{profile ? "Edit profile" : "New profile"}</DialogTitle>
          <DialogDescription>
            Any OpenAI-compatible endpoint. The key is sent only to this base URL.
          </DialogDescription>
        </DialogHeader>
        {/* Keyed by profile so each open starts from the saved values. */}
        <ProfileForm
          key={profile?.id ?? "new"}
          profile={profile}
          onSaved={(saved) => {
            onSaved(saved)
            onOpenChange(false)
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
