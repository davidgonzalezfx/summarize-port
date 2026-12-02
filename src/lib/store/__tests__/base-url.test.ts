import { describe, expect, it } from "vitest"
import { isAllowedBaseUrl } from "../profile-schema"

describe("isAllowedBaseUrl", () => {
  it.each([
    "https://api.example.com/v1",
    "http://localhost:4000/v1",
    "http://127.0.0.1:8080/v1",
    "https://localhost/v1",
    "http://[::1]:4000/v1",
  ])("allows %s", (url) => {
    expect(isAllowedBaseUrl(url)).toBe(true)
  })

  it.each([
    "ftp://example.com",
    "not a url",
    "http://api.example.com/v1",
    "https://user:pass@api.example.com/v1",
    "https://token@api.example.com/v1",
    "https://10.0.0.5/v1",
    "https://192.168.1.20/v1",
    "http://172.16.4.1/v1",
    "https://169.254.169.254/latest",
    "https://0.0.0.0/v1",
    "https://[fd00::1]/v1",
    "https://[fe80::1]/v1",
    "https://[::ffff:10.0.0.1]/v1",
  ])("rejects %s", (url) => {
    expect(isAllowedBaseUrl(url)).toBe(false)
  })
})
