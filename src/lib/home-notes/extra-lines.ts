import extra from "./extra-lines.json";
import type { NoteFact, NoteKind } from "./facts";

export type LineSet = "personal" | "group";
type ExtraLines = Record<LineSet, Partial<Record<NoteKind, string[]>>>;

/** Adds the approved lines from `npm run notes:ideas` to each fact. They are written
 * to suit any fact of their kind, so they need none of the conditions in `facts.ts`. */
export function withExtraLines(
  facts: NoteFact[],
  set: LineSet,
  lines: ExtraLines = extra,
): NoteFact[] {
  return facts.map((fact) => ({
    ...fact,
    lines: [...fact.lines, ...(lines[set][fact.kind] ?? [])],
  }));
}
