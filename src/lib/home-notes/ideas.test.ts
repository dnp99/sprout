import { describe, expect, it } from "vitest";
import en from "@/messages/en-CA.json";
import fr from "@/messages/fr-CA.json";
import hans from "@/messages/zh-Hans.json";
import hant from "@/messages/zh-Hant.json";
import extra from "./extra-lines.json";
import { withExtraLines } from "./extra-lines";
import { addIdea, ideaProblem, ideaPrompt, linesOf, TOPICS, type NoteIdea } from "./ideas";

const idea = (text: Partial<NoteIdea["text"]> = {}): NoteIdea => ({
  set: "personal",
  kind: "quiet",
  approved: true,
  text: {
    "en-CA": "{count} days. The till misses you.",
    "fr-CA": "{count} jours. La caisse s’ennuie.",
    "zh-Hans": "{count} 天了，收银台想你了。",
    "zh-Hant": "{count} 天了，收銀台想你了。",
    ...text,
  },
});

describe("new Home note ideas", () => {
  it("accepts a sound draft", () => expect(ideaProblem(idea(), [])).toBeNull());

  it.each([
    [{ "fr-CA": "{nombre} jours. La caisse s’ennuie." }, "fr-CA: wrong placeholders"],
    [{ "zh-Hant": "收銀台想你了。" }, "zh-Hant: wrong placeholders"],
    [{ "en-CA": "{count} days, {count} of them quiet." }, "en-CA: wrong placeholders"],
    [{ "en-CA": "{count} days. It's quiet." }, "en-CA: unsafe character"],
    [{ "en-CA": "{count} days. You saved $50." }, "en-CA: invented number"],
    [{ "en-CA": "{count} days. The casino misses you." }, "en-CA: sensitive topic"],
    [{ "fr-CA": " " }, "fr-CA: empty"],
  ])("rejects %j", (text, problem) => expect(ideaProblem(idea(text), [])).toBe(problem));

  it("rejects a repeat and a comparison that doesn't say with what", () => {
    expect(ideaProblem(idea(), ["{count} days: the till misses you!"])).toBe("already exists");
    const vague = "{amount} less. Nice.";
    const down = { "en-CA": vague, "fr-CA": vague, "zh-Hans": vague, "zh-Hant": vague };
    expect(ideaProblem({ ...idea(down), kind: "totalDown" }, [])).toBe("en-CA: missing comparison");
  });

  it("sends the model only templates and published lines", () => {
    const prompt = ideaPrompt("group", ["{place} again?"], 4);
    for (const { kind } of TOPICS.group) expect(prompt).toContain(`- ${kind}: `);
    expect(prompt).toContain("{place} again?");
  });

  it("adds an approved line after the last one in every language", () => {
    const catalog = () => ({ homeNotes: { lines: { quiet1: "a", quiet4: "b" }, groupLines: {} } });
    const catalogs = {
      "en-CA": catalog(),
      "fr-CA": catalog(),
      "zh-Hans": catalog(),
      "zh-Hant": catalog(),
    };
    expect(addIdea(idea(), catalogs)).toBe("quiet5");
    expect(linesOf(catalogs["zh-Hant"], "personal").quiet5).toBe("{count} 天了，收銀台想你了。");
  });

  it("offers extra lines only for their own kind and ledger", () => {
    const facts = [{ kind: "quiet" as const, lines: ["quiet1"] }];
    const lines = { personal: { quiet: ["quiet5"] }, group: { quiet: ["quiet9"] } };
    expect(withExtraLines(facts, "personal", lines)[0].lines).toEqual(["quiet1", "quiet5"]);
    expect(withExtraLines(facts, "group", lines)[0].lines).toEqual(["quiet1", "quiet9"]);
  });

  it("has every shipped extra line in all four catalogs", () => {
    for (const catalog of [en, fr, hans, hant]) {
      const { lines, groupLines } = catalog.homeNotes;
      for (const name of Object.values<string[]>(extra.personal).flat())
        expect(lines).toHaveProperty([name]);
      for (const name of Object.values<string[]>(extra.group).flat())
        expect(groupLines).toHaveProperty([name]);
    }
  });
});
