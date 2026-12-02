import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExtractionError } from "../errors";
import { fetchCapped } from "../http";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn() }));

const lookupMock = vi.mocked(lookup);
const fetchMock = vi.fn<(input: URL, init: RequestInit) => Promise<Response>>();

const BLOCKED = "This address cannot be fetched.";
const OPTIONS = { timeoutMs: 1_000, maxBytes: 1024 };

/** Resolves hostnames from a fixed table, so no DNS query leaves the test. IP literals resolve to themselves, as in dns.lookup. */
function resolveTo(table: Record<string, string>): void {
  lookupMock.mockImplementation((async (hostname: string) => {
    const address = isIP(hostname) ? hostname : table[hostname];
    if (!address) throw new Error("ENOTFOUND");
    return [{ address, family: address.includes(":") ? 6 : 4 }];
  }) as unknown as typeof lookup);
}

function redirect(location: string, status = 302): Response {
  return new Response(null, { status, headers: { location } });
}

function page(body: string): Response {
  return new Response(body, { status: 200, headers: { "content-type": "text/html" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  resolveTo({
    "public.example": "93.184.216.34",
    "other.example": "93.184.216.35",
    "internal.example": "10.0.0.5",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("fetchCapped", () => {
  it("follows a public redirect and reports the final URL", async () => {
    fetchMock
      .mockResolvedValueOnce(redirect("https://other.example/article"))
      .mockResolvedValueOnce(page("<p>hello</p>"));

    const result = await fetchCapped("https://public.example/start", OPTIONS);

    expect(result.finalUrl).toBe("https://other.example/article");
    expect(result.body).toBe("<p>hello</p>");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refuses a URL with embedded credentials before any request", async () => {
    await expect(fetchCapped("https://user:pass@public.example/", OPTIONS)).rejects.toThrow(
      ExtractionError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lookupMock).not.toHaveBeenCalled();
  });

  it("refuses a host whose DNS answer is private", async () => {
    await expect(fetchCapped("https://internal.example/", OPTIONS)).rejects.toThrow(BLOCKED);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a literal loopback address", async () => {
    await expect(fetchCapped("http://127.0.0.1/", OPTIONS)).rejects.toThrow(BLOCKED);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-checks a redirect hop and never requests an internal address", async () => {
    fetchMock.mockResolvedValueOnce(redirect("http://169.254.169.254/latest/meta-data/"));

    await expect(fetchCapped("https://public.example/start", OPTIONS)).rejects.toThrow(BLOCKED);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("re-checks a redirect hop whose host resolves to a private address", async () => {
    fetchMock.mockResolvedValueOnce(redirect("https://internal.example/secret"));

    await expect(fetchCapped("https://public.example/start", OPTIONS)).rejects.toThrow(BLOCKED);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses a redirect to an unsupported scheme", async () => {
    fetchMock.mockResolvedValueOnce(redirect("ftp://public.example/file"));

    await expect(fetchCapped("https://public.example/start", OPTIONS)).rejects.toThrow(
      "Only http and https links are supported.",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives up after five redirects", async () => {
    fetchMock.mockImplementation(async () => redirect("https://public.example/loop"));

    await expect(fetchCapped("https://public.example/start", OPTIONS)).rejects.toThrow(
      "This link redirects too many times.",
    );
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});
