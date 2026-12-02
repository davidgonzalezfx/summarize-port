import { describe, expect, it } from "vitest"

import { rejectCrossSite } from "../_lib/http"

const requestWith = (site?: string) =>
  new Request("http://localhost/api/jobs/x/cancel", { method: "POST", headers: site ? { "sec-fetch-site": site } : {} })

describe("rejectCrossSite", () => {
  it("lets same-origin and user-typed requests through", () => {
    expect(rejectCrossSite(requestWith("same-origin"))).toBeNull()
    expect(rejectCrossSite(requestWith("none"))).toBeNull()
  })

  it("refuses cross-site requests and requests without the header with 403", async () => {
    for (const site of ["cross-site", "same-site", undefined]) {
      const response = rejectCrossSite(requestWith(site))
      expect(response?.status).toBe(403)
    }
  })
})
