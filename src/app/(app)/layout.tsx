import { JobCompletionWatcher } from "@/components/jobs/job-completion-watcher"
import { JobListProvider } from "@/components/jobs/job-list-provider"
import { AppShell } from "@/components/shell/app-shell"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <JobListProvider>
      <AppShell>
        {children}
        <JobCompletionWatcher />
      </AppShell>
    </JobListProvider>
  )
}
