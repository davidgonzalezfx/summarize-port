export type SourceKind = "web" | "youtube" | "twitter";

export type ExtractedSource = {
  kind: SourceKind;
  url: string;
  canonicalUrl: string;
  title: string | null;
  author: string | null;
  text: string;
};
