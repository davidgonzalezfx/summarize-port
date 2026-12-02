import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { assertAllowedUrl, BLOCKED_ADDRESS_MESSAGE, isBlockedAddress } from "./address";
import { ExtractionError } from "./errors";

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36";

export type CappedResponse = { response: Response; body: string; finalUrl: string };

const MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const TOO_MANY_REDIRECTS_MESSAGE = "This link redirects too many times.";
const INVALID_REDIRECT_MESSAGE = "This page redirected to an invalid address.";

type FetchOptions = {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
  maxBytes: number;
};

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

function tooLarge(): ExtractionError {
  return new ExtractionError("This page is too large to process.");
}

async function readCapped(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw tooLarge();
  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function bareHostname(hostname: string): string {
  return hostname.replace(/^\[(.*)\]$/, "$1");
}

/** Refuses a host when any address DNS returns is not public, so one bad record is enough to block it. */
export async function assertPublicHost(hostname: string): Promise<void> {
  let addresses: LookupAddress[];
  try {
    addresses = await lookup(bareHostname(hostname), { all: true });
  } catch {
    throw new ExtractionError(`Could not reach ${hostname}.`);
  }
  if (addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new ExtractionError(BLOCKED_ADDRESS_MESSAGE);
  }
}

async function sendRequest(target: URL, init: RequestInit): Promise<Response> {
  try {
    return await fetch(target, { ...init, redirect: "manual" });
  } catch (error) {
    throw new ExtractionError(
      isTimeout(error)
        ? `Request to ${target.hostname} timed out.`
        : `Could not reach ${target.hostname}.`,
    );
  }
}

function redirectTarget(response: Response, current: URL): URL | null {
  const location = response.headers.get("location");
  if (!REDIRECT_STATUSES.has(response.status) || !location) return null;
  try {
    return new URL(location, current);
  } catch {
    throw new ExtractionError(INVALID_REDIRECT_MESSAGE);
  }
}

/** Browsers switch to GET after 303, and after 301/302 for POST. Other redirects keep the method and body. */
function followRedirect(init: RequestInit, status: number): RequestInit {
  const switchesToGet =
    status === 303 || ((status === 301 || status === 302) && init.method === "POST");
  return switchesToGet ? { ...init, method: "GET", body: undefined } : init;
}

async function readBody(response: Response, host: string, maxBytes: number): Promise<string> {
  try {
    return await readCapped(response, maxBytes);
  } catch (error) {
    if (error instanceof ExtractionError) throw error;
    throw new ExtractionError(
      isTimeout(error) ? `Request to ${host} timed out.` : `Could not read the response from ${host}.`,
    );
  }
}

/**
 * Fetches a URL with a timeout and a body size cap. Redirects are followed by
 * hand so every hop gets the same scheme, port and address checks as the first
 * request. Does not judge the HTTP status; callers decide with failIfNotOk.
 */
export async function fetchCapped(url: string, options: FetchOptions): Promise<CappedResponse> {
  let target = new URL(url);
  let init: RequestInit = {
    method: options.method ?? "GET",
    headers: options.headers,
    body: options.body,
    signal: AbortSignal.timeout(options.timeoutMs),
  };

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    assertAllowedUrl(target);
    await assertPublicHost(target.hostname);
    const response = await sendRequest(target, init);
    const next = redirectTarget(response, target);
    if (!next) {
      const body = await readBody(response, target.hostname, options.maxBytes);
      return { response, body, finalUrl: target.toString() };
    }
    await response.body?.cancel();
    init = followRedirect(init, response.status);
    target = next;
  }
  throw new ExtractionError(TOO_MANY_REDIRECTS_MESSAGE);
}

export function failIfNotOk(response: Response): void {
  if (!response.ok) {
    throw new ExtractionError(
      `The site responded with HTTP ${response.status}. It may be blocking automated access.`,
    );
  }
}
