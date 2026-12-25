import type { LineSet } from "./extra-lines";
import type { NoteIdea } from "./ideas";

/** The monthly GitHub issue: a checklist to read and tick, with every translation in a
 * folded block so a ticked joke can be read back whole. */
const HEADING: Record<LineSet, string> = { personal: "Personal", group: "Groups" };
type Stored = Omit<NoteIdea, "approved"> & { id: string };

export function issueSection(set: LineSet, ideas: NoteIdea[]): string {
  const stored: Stored[] = ideas.map(({ kind, text }, index) => ({
    id: `${set === "group" ? "G" : "P"}${index + 1}`,
    set,
    kind,
    text,
  }));
  return [
    `## ${HEADING[set]}`,
    "",
    ...stored.map(({ id, text }) => `- [ ] **${id}** ${text["en-CA"]}`),
    "",
    `<details><summary>${HEADING[set]} in all four languages</summary>`,
    "",
    "```json",
    JSON.stringify(stored, null, 2),
    "```",
    "",
    "</details>",
    "",
  ].join("\n");
}

/** Ticked jokes. The checklist's wording wins, so a joke can be edited while ticking. */
export function tickedIdeas(body: string): NoteIdea[] {
  // GitHub saves edited issues with Windows line endings.
  const text = body.replace(/\r\n/g, "\n");
  const stored = new Map(
    [...text.matchAll(/```json\n([\s\S]*?)\n```/g)]
      .flatMap((match) => JSON.parse(match[1]) as Stored[])
      .map((idea) => [idea.id, idea]),
  );
  return [...text.matchAll(/^- \[[xX]\] \*\*([PG]\d+)\*\* (.+)$/gm)].map(([, id, english]) => {
    const idea = stored.get(id);
    if (!idea) throw new Error(`${id} has no translations in the issue.`);
    const { set, kind } = idea;
    return { set, kind, text: { ...idea.text, "en-CA": english.trim() }, approved: true };
  });
}
