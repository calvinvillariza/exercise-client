import data from "./snippets.generated.json";

export interface Snippet {
  /** Path inside the exercise-api repo. */
  file: string;
  startLine: number;
  /** File line numbers (not offsets) to emphasise. */
  highlight: number[];
  note: string;
  /** GitHub link pinned to the commit the code was read from. */
  url: string;
  code: string;
}

export interface TopicCode {
  main: Snippet;
  support: Snippet[];
}

/** Keyed by exercise slug. Generated: edit scripts/sync-snippets.mjs instead. */
export const snippets: Record<string, TopicCode | undefined> = data;
