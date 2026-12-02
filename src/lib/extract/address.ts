import { isIP } from "node:net";
import { ExtractionError } from "./errors";

export const BLOCKED_ADDRESS_MESSAGE = "This address cannot be fetched.";

const UNSUPPORTED_SCHEME_MESSAGE = "Only http and https links are supported.";
const CREDENTIALS_OR_PORT_MESSAGE =
  "Links with a username, password or non-standard port are not supported.";
const ALLOWED_PORTS = new Set(["", "80", "443"]);

/**
 * IPv4 ranges that never serve public content: this-network, private, loopback,
 * link-local (including the cloud metadata address), carrier-grade NAT,
 * benchmarking, multicast and reserved (including broadcast).
 */
const BLOCKED_IPV4_RANGES: readonly (readonly [base: string, prefixBits: number])[] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
];

type Ipv6Groups = [number, number, number, number, number, number, number, number];

function ipv4ToNumber(ip: string): number {
  return ip.split(".").reduce((total, octet) => total * 256 + Number(octet), 0);
}

function inRange(value: number, base: number, prefixBits: number): boolean {
  const size = 2 ** (32 - prefixBits);
  return Math.floor(value / size) === Math.floor(base / size);
}

function isBlockedIPv4Number(value: number): boolean {
  return BLOCKED_IPV4_RANGES.some(([base, bits]) => inRange(value, ipv4ToNumber(base), bits));
}

/** Expands a valid IPv6 literal into its eight 16-bit groups, handling `::` and a dotted IPv4 tail. */
function ipv6Groups(ip: string): Ipv6Groups {
  let address = ip;
  const embeddedIpv4 = /:(\d+\.\d+\.\d+\.\d+)$/.exec(ip)?.[1];
  if (embeddedIpv4) {
    const value = ipv4ToNumber(embeddedIpv4);
    const hextets = `${Math.floor(value / 65536).toString(16)}:${(value % 65536).toString(16)}`;
    address = `${ip.slice(0, -embeddedIpv4.length)}${hextets}`;
  }

  const [headPart = "", tailPart = ""] = address.split("::");
  const parseGroups = (part: string): number[] =>
    part === "" ? [] : part.split(":").map((group) => parseInt(group, 16));
  const head = parseGroups(headPart);
  const tail = parseGroups(tailPart);
  const zeros = Array<number>(8 - head.length - tail.length).fill(0);
  return [...head, ...zeros, ...tail] as Ipv6Groups;
}

function isBlockedIPv6(ip: string): boolean {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = ipv6Groups(ip);
  const isIpv4Mapped = [g0, g1, g2, g3, g4].every((group) => group === 0) && (g5 === 0 || g5 === 0xffff);
  if (isIpv4Mapped) return isBlockedIPv4Number(g6 * 65536 + g7);

  const isLinkLocal = (g0 & 0xffc0) === 0xfe80;
  const isUniqueLocal = (g0 & 0xfe00) === 0xfc00;
  const isMulticast = (g0 & 0xff00) === 0xff00;
  const isNat64 = g0 === 0x64 && g1 === 0xff9b;
  const is6to4 = g0 === 0x2002;
  return isLinkLocal || isUniqueLocal || isMulticast || isNat64 || is6to4;
}

/** True when the address is not a public unicast IP. Anything that is not an IP literal is treated as blocked. */
export function isBlockedAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isBlockedIPv4Number(ipv4ToNumber(ip));
  if (version === 6) return isBlockedIPv6(ip);
  return true;
}

/**
 * Checks the scheme, credentials and port of a URL. Embedded credentials and
 * unusual ports are refused: public pages never need them, and they are a
 * common way to address internal services.
 */
export function assertAllowedUrl(url: URL): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ExtractionError(UNSUPPORTED_SCHEME_MESSAGE);
  }
  if (url.username || url.password || !ALLOWED_PORTS.has(url.port)) {
    throw new ExtractionError(CREDENTIALS_OR_PORT_MESSAGE);
  }
}
