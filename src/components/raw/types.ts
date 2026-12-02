export type RawFile = {
  id: string
  title: string | null
  kind: "web" | "youtube" | "twitter"
  url: string
  createdAt: string
  charCount: number
  filename: string
}
