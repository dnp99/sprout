import { expect, it } from "vitest";
import type { NoteIdea } from "./ideas";
import { issueSection, tickedIdeas } from "./ideas-issue";

const idea = (set: "personal" | "group", english: string): NoteIdea => ({
  set,
  kind: "quiet",
  approved: false,
  text: {
    "en-CA": english,
    "fr-CA": "{count} jours",
    "zh-Hans": "{count} 天",
    "zh-Hant": "{count} 天",
  },
});
const body = [
  issueSection("personal", [
    idea("personal", "{count} days. One."),
    idea("personal", "{count} days. Two."),
  ]),
  issueSection("group", [idea("group", "{count} days. Three.")]),
].join("\n");

it("takes only ticked jokes, with their translations", () => {
  expect(tickedIdeas(body)).toEqual([]);
  const ticked = body
    .replace("- [ ] **P2**", "- [x] **P2**")
    .replace("- [ ] **G1**", "- [X] **G1**");
  const wanted = [idea("personal", "{count} days. Two."), idea("group", "{count} days. Three.")];
  expect(tickedIdeas(ticked)).toEqual(wanted.map((item) => ({ ...item, approved: true })));
  expect(tickedIdeas(ticked.replace(/\n/g, "\r\n"))).toHaveLength(2);
});

it("keeps wording edited in the checklist", () => {
  const edited = body.replace(
    "- [ ] **P1** {count} days. One.",
    "- [x] **P1** {count} days. Better.",
  );
  expect(tickedIdeas(edited)[0].text).toMatchObject({
    "en-CA": "{count} days. Better.",
    "fr-CA": "{count} jours",
  });
});

it("refuses a ticked line without translations", () => {
  expect(() => tickedIdeas("- [x] **P9** {count} days.")).toThrow("P9");
});
