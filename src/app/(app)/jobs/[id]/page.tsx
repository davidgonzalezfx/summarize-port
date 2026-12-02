import { notFound } from "next/navigation"

import { JobView } from "@/components/jobs/job-view"
import { getJobService } from "@/lib/jobs/service"
import { getSource } from "@/lib/store/sources"

export const dynamic = "force-dynamic"

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const result = await getJobService().get(id)
  if (!result.ok) notFound()
  const source = await getSource(result.value.sourceId)
  const sourceTitle = source ? (source.title ?? new URL(source.canonicalUrl).hostname) : "Untitled source"
  return <JobView key={id} job={result.value} sourceTitle={sourceTitle} />
}
