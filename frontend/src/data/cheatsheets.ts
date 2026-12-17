import raw from "./cheatsheets.json";

// Simplified one-page pathology sheets per topic (condensed offline from the chapter notes by scripts/gen_cheatsheet.py).
export type CheatItem = { group: string; name: string; findings: string; clue: string; pearl: string };
export const cheatsheets = raw as Record<string, CheatItem[]>;
