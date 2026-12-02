const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function fromCodePoint(codePoint: number, fallback: string): string {
  const valid = Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff;
  return valid ? String.fromCodePoint(codePoint) : fallback;
}

export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (/^#x/i.test(body)) return fromCodePoint(parseInt(body.slice(2), 16), match);
    if (body.startsWith("#")) return fromCodePoint(parseInt(body.slice(1), 10), match);
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

export function collapseWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}
