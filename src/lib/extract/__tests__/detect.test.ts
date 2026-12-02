import { describe, expect, it } from "vitest";
import { detectSource, tweetRef, youtubeVideoId } from "../detect";

const VIDEO = "dQw4w9WgXcQ";

describe("detectSource", () => {
  it.each([
    [`https://www.youtube.com/watch?v=${VIDEO}`, { kind: "youtube", videoId: VIDEO }],
    [`https://youtube.com/watch?feature=share&v=${VIDEO}&t=42`, { kind: "youtube", videoId: VIDEO }],
    [`https://m.youtube.com/watch?v=${VIDEO}`, { kind: "youtube", videoId: VIDEO }],
    [`https://youtu.be/${VIDEO}?si=abc`, { kind: "youtube", videoId: VIDEO }],
    [`https://www.youtube.com/shorts/${VIDEO}`, { kind: "youtube", videoId: VIDEO }],
    [`https://www.youtube.com/embed/${VIDEO}`, { kind: "youtube", videoId: VIDEO }],
    [`https://x.com/jack/status/20`, { kind: "twitter", handle: "jack", tweetId: "20" }],
    [`https://twitter.com/jack/status/20?s=20`, { kind: "twitter", handle: "jack", tweetId: "20" }],
    [`https://www.x.com/jack/status/20/photo/1`, { kind: "twitter", handle: "jack", tweetId: "20" }],
    [`https://example.com/news/article`, { kind: "web" }],
    [`https://www.youtube.com/@somechannel`, { kind: "web" }],
    [`https://www.youtube.com/watch?v=short`, { kind: "web" }],
    [`https://youtube.com/watch`, { kind: "web" }],
    [`https://x.com/jack`, { kind: "web" }],
    [`https://x.com/jack/status/abc`, { kind: "web" }],
    [`https://x.com/i/web/status/20`, { kind: "web" }],
    [`https://notx.com/jack/status/20`, { kind: "web" }],
    [`https://example.com/youtube.com/watch?v=${VIDEO}`, { kind: "web" }],
  ])("classifies %s", (raw, expected) => {
    expect(detectSource(new URL(raw))).toEqual(expected);
  });
});

describe("id extractors", () => {
  it("returns null for YouTube hosts without a valid id", () => {
    expect(youtubeVideoId(new URL("https://youtu.be/"))).toBeNull();
    expect(youtubeVideoId(new URL("https://www.youtube.com/shorts/"))).toBeNull();
  });

  it("returns null for Twitter URLs that are not status links", () => {
    expect(tweetRef(new URL("https://x.com/home"))).toBeNull();
    expect(tweetRef(new URL("https://x.com/jack/status/12a"))).toBeNull();
  });
});
