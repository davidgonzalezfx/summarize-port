import { modelsResponse } from "@/app/api/_lib/models"

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params
  return modelsResponse(id)
}
