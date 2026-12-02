import { RawLibrary } from "@/components/raw/raw-library"

export default function RawPage() {
  return (
    <div className="flex flex-col gap-4 px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold">Raw data</h1>
      <RawLibrary />
    </div>
  )
}
