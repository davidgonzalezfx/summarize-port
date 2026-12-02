import { collapseWhitespace, decodeEntities } from "./text";

export type InnertubeConfig = {
  apiKey: string;
  context: Record<string, unknown>;
  params: string;
  clientName: string | null;
  clientVersion: string | null;
};

export type CaptionTrack = { baseUrl: string; languageCode: string; automatic: boolean };

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Walks a parsed JSON value by object keys and array indexes. */
export function dig(value: unknown, path: readonly (string | number)[]): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (typeof key === "number") {
      if (!Array.isArray(current)) return undefined;
      current = current[key];
    } else {
      if (!isRecord(current)) return undefined;
      current = current[key];
    }
  }
  return current;
}

/**
 * Parses the balanced JSON object that follows `token` in an HTML page.
 * Braces inside JSON strings are ignored.
 */
export function readJsonObjectAfter(source: string, token: string): Json | null {
  const tokenIndex = source.indexOf(token);
  if (tokenIndex < 0) return null;
  const start = source.indexOf("{", tokenIndex + token.length);
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaping = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaping) escaping = false;
      else if (char === "\\") escaping = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          const parsed: unknown = JSON.parse(source.slice(start, index + 1));
          return isRecord(parsed) ? parsed : null;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function extractYoutubeTitle(html: string): string | null {
  const ogTitle = /<meta[^>]+property="og:title"[^>]*>/i.exec(html)?.[0];
  const ogContent = ogTitle ? /content="([^"]*)"/i.exec(ogTitle)?.[1] : undefined;
  const pageTitle = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const raw = ogContent ?? pageTitle ?? "";
  const title = collapseWhitespace(decodeEntities(raw)).replace(/\s+-\s+YouTube$/, "");
  return title.length > 0 ? title : null;
}

export function extractInnertubeApiKey(html: string): string | null {
  return /"INNERTUBE_API_KEY":"([^"]+)"/.exec(html)?.[1] ?? null;
}

export function extractInnertubeConfig(html: string): InnertubeConfig | null {
  const apiKey = extractInnertubeApiKey(html);
  const params = /"getTranscriptEndpoint":\{"params":"([^"]+)"\}/.exec(html)?.[1];
  const context = readJsonObjectAfter(html, '"INNERTUBE_CONTEXT":');
  if (!apiKey || !params || !context) return null;

  return {
    apiKey,
    context,
    params,
    clientName: /"INNERTUBE_CONTEXT_CLIENT_NAME":(\d+)/.exec(html)?.[1] ?? null,
    clientVersion: /"INNERTUBE_CONTEXT_CLIENT_VERSION":"([^"]+)"/.exec(html)?.[1] ?? null,
  };
}

/** Joins the transcript panel segments returned by youtubei get_transcript. */
export function parseTranscriptResponse(data: unknown): string | null {
  const segments = dig(data, [
    "actions",
    0,
    "updateEngagementPanelAction",
    "content",
    "transcriptRenderer",
    "content",
    "transcriptSearchPanelRenderer",
    "body",
    "transcriptSegmentListRenderer",
    "initialSegments",
  ]);
  if (!Array.isArray(segments)) return null;

  const lines = segments
    .map((segment) => {
      const runs = dig(segment, ["transcriptSegmentRenderer", "snippet", "runs"]);
      if (!Array.isArray(runs)) return "";
      return runs.map((run) => (isRecord(run) && typeof run.text === "string" ? run.text : "")).join("");
    })
    .map(collapseWhitespace)
    .filter((line) => line.length > 0);

  return lines.length > 0 ? lines.join("\n") : null;
}

function trackLabel(track: Json): string {
  const name = track.name;
  if (!isRecord(name)) return "";
  if (typeof name.simpleText === "string") return name.simpleText;
  if (!Array.isArray(name.runs)) return "";
  return name.runs.map((run) => (isRecord(run) && typeof run.text === "string" ? run.text : "")).join("");
}

/** Caption tracks from a player response, manual tracks first, English first within each group. */
export function rankCaptionTracks(playerResponse: unknown): CaptionTrack[] {
  const raw = dig(playerResponse, ["captions", "playerCaptionsTracklistRenderer", "captionTracks"]);
  if (!Array.isArray(raw)) return [];

  const tracks: (CaptionTrack & { label: string })[] = [];
  for (const entry of raw) {
    if (!isRecord(entry) || typeof entry.baseUrl !== "string") continue;
    const languageCode = typeof entry.languageCode === "string" ? entry.languageCode.toLowerCase() : "";
    const kind = typeof entry.kind === "string" ? entry.kind.toLowerCase() : "";
    tracks.push({
      baseUrl: entry.baseUrl,
      languageCode,
      automatic: kind === "asr",
      label: trackLabel(entry),
    });
  }

  const isEnglish = (track: CaptionTrack) =>
    track.languageCode === "en" || track.languageCode.startsWith("en-");
  return tracks
    .toSorted((left, right) => {
      const automatic = Number(left.automatic) - Number(right.automatic);
      if (automatic !== 0) return automatic;
      return Number(!isEnglish(left)) - Number(!isEnglish(right));
    })
    .map(({ baseUrl, languageCode, automatic }) => ({ baseUrl, languageCode, automatic }));
}

/** Parses timedtext XML (`<text>` or srv3 `<p>` elements). Timing attributes are dropped. */
export function parseCaptionXml(xml: string): string | null {
  const lines: string[] = [];
  for (const match of xml.matchAll(/<(text|p)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const inner = (match[2] ?? "").replace(/<[^>]+>/g, "");
    const line = collapseWhitespace(decodeEntities(inner));
    if (line.length > 0) lines.push(line);
  }
  return lines.length > 0 ? lines.join("\n") : null;
}
