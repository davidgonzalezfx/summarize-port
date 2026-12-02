import type { SourceKind } from "../store/types";

export type ExtractedSource = {
  kind: SourceKind;
  url: string;
  canonicalUrl: string;
  title: string | null;
  author: string | null;
  text: string;
};
