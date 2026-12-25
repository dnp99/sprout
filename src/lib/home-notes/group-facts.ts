import { withExtraLines } from "./extra-lines";
import { ownFacts, type NoteFact, type NoteInput } from "./facts";

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => `${prefix}${from + index}`);

/** What a group's own notes can say. The rules are Personal's; the jokes differ
 * (`homeNotes.groupLines`) and speak to everyone, never to whoever paid.
 * - Budget praise is left out: group budgets are saved per month, and Home only has
 *   this month's, so it could congratulate a group on a budget it missed.
 * - So is "welcome back": one person's absence says nothing about the group. */
export function groupNoteFacts(input: NoteInput): NoteFact[] {
  const facts = ownFacts(input).flatMap((fact): NoteFact[] => {
    switch (fact.kind) {
      case "spot":
        return [{ ...fact, lines: range("spot", 1, 8) }];
      case "categoryDown": {
        // The first two are about cooking, like Personal's first line.
        const dining = fact.lines.includes("categoryDown1");
        return [{ ...fact, lines: range("categoryDown", dining ? 1 : 3, 6) }];
      }
      case "totalDown":
        return [{ ...fact, lines: range("totalDown", 1, 5) }];
      case "quiet":
        return [{ ...fact, lines: range("quiet", 1, 4) }];
      case "streak":
        return [{ ...fact, lines: range("streak", 1, 4) }];
      case "milestone":
        return fact.once === "month1" ? [] : [fact];
      default:
        return [];
    }
  });
  return withExtraLines(facts, "group");
}
