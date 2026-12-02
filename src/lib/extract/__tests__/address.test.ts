import { describe, expect, it } from "vitest";
import { assertAllowedUrl, isBlockedAddress } from "../address";
import { ExtractionError } from "../errors";

describe("isBlockedAddress", () => {
  it.each([
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "100.100.100.200",
    "127.0.0.1",
    "127.255.255.254",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.0.0.1",
    "192.168.1.1",
    "198.18.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "::127.0.0.1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:10.0.0.1",
    "fe80::1",
    "febf::1",
    "fc00::1",
    "fd00:ec2::254",
    "ff02::1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    "8.8.8.8",
    "93.184.216.34",
    "172.15.255.255",
    "172.32.0.1",
    "100.63.255.255",
    "198.17.255.255",
    "223.255.255.255",
    "::ffff:8.8.8.8",
    "2001:4860:4860::8888",
    "2606:4700:4700::1111",
  ])("allows public address %s", (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });

  it("blocks anything that is not an IP literal", () => {
    expect(isBlockedAddress("localhost")).toBe(true);
    expect(isBlockedAddress("")).toBe(true);
  });
});

describe("assertAllowedUrl", () => {
  it.each([
    "https://example.com/",
    "http://example.com/path?q=1",
    "https://example.com:443/",
    "http://example.com:443/",
    "http://example.com:80/",
  ])("allows %s", (input) => {
    expect(() => assertAllowedUrl(new URL(input))).not.toThrow();
  });

  it.each([
    ["ftp://example.com/file", "Only http and https links are supported."],
    ["file:///etc/passwd", "Only http and https links are supported."],
    [
      "https://user:pass@example.com/",
      "Links with a username, password or non-standard port are not supported.",
    ],
    [
      "https://user@example.com/",
      "Links with a username, password or non-standard port are not supported.",
    ],
    [
      "https://example.com:8443/",
      "Links with a username, password or non-standard port are not supported.",
    ],
    [
      "http://example.com:22/",
      "Links with a username, password or non-standard port are not supported.",
    ],
  ])("rejects %s", (input, message) => {
    expect(() => assertAllowedUrl(new URL(input))).toThrow(ExtractionError);
    expect(() => assertAllowedUrl(new URL(input))).toThrow(message);
  });
});
