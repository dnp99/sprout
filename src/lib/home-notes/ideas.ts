import type { NoteKind } from "./facts";
import type { LineSet } from "./extra-lines";
import { isSensitive } from "./sensitive";

/** Drafting new Home notes with Claude. The model sees blank templates and Sprout's own
 * published lines only; nothing here reads a person's records. */
export const IDEA_LOCALES = ["en-CA", "fr-CA", "zh-Hans", "zh-Hant"] as const;
export type IdeaLocale = (typeof IDEA_LOCALES)[number];
export interface NoteIdea {
  set: LineSet;
  kind: NoteKind;
  text: Record<IdeaLocale, string>;
  approved: boolean;
}

interface Topic {
  kind: NoteKind;
  about: string;
  placeholders: string[];
  /** The claim would be false without these words. */
  must?: Record<IdeaLocale, string>;
}
const COMPARED = {
  "en-CA": "this time last month",
  "fr-CA": "pareille date le mois dernier",
  "zh-Hans": "上月同期",
  "zh-Hant": "上月同期",
};
const SPOT: Topic = {
  kind: "spot",
  about: "{place} was visited {count} times in the last 30 days (4 or more). Any kind of shop.",
  placeholders: ["place", "count"],
};
const CATEGORY: Topic = {
  kind: "categoryDown",
  about: "Spending on {category} is {amount} lower than by this time last month. Any category.",
  placeholders: ["category", "amount"],
  must: COMPARED,
};
const TOTAL: Topic = {
  kind: "totalDown",
  about: "All spending is {amount} lower than by this time last month.",
  placeholders: ["amount"],
  must: COMPARED,
};
const QUIET: Topic = {
  kind: "quiet",
  about: "{count} full days (3 to 14) without any spending.",
  placeholders: ["count"],
};
const STREAK: Topic = {
  kind: "streak",
  about: "Something was logged {count} days in a row (5 or more).",
  placeholders: ["count"],
};
export const TOPICS: Record<LineSet, Topic[]> = {
  personal: [
    SPOT,
    CATEGORY,
    TOTAL,
    QUIET,
    STREAK,
    {
      kind: "budgetStreak",
      about: "{category} stayed under its monthly budget {count} months in a row (3 or more).",
      placeholders: ["category", "count"],
    },
    {
      kind: "away",
      about: "The person is back after {count} days away (7 or more). Warm, no guilt.",
      placeholders: ["count"],
    },
  ],
  group: [
    SPOT,
    CATEGORY,
    TOTAL,
    {
      ...QUIET,
      about: "{count} full days (3 to 14) without group spending; members may still spend.",
    },
    STREAK,
  ],
};

export function ideaPrompt(set: LineSet, existing: string[], perTopic: number): string {
  const voice =
    set === "personal"
      ? "Reader: one person looking at their own budget. Mix teasing about habits with praise. A bit bold, never mean."
      : "Readers: friends or a household sharing expenses. Edgier and funnier. Tease the whole group; never a member, and never who paid.";
  return [
    `Write ${perTopic} new one-line jokes for each topic below, for the home page of a budgeting app.`,
    voice,
    "",
    "Topics, with every placeholder the line must contain exactly once, spelled exactly so:",
    ...TOPICS[set].map(({ kind, about, placeholders, must }) => {
      const wording = must
        ? ` Each language must contain: ${IDEA_LOCALES.map((l) => `${l} "${must[l]}"`).join(", ")}.`
        : "";
      return `- ${kind}: ${about} Placeholders: ${placeholders.map((p) => `{${p}}`).join(" ")}.${wording}`;
    }),
    "",
    "Rules:",
    "- State only what the topic says. No predictions, advice, or invented numbers.",
    "- {place} and {category} can be anything, so do not assume food, coffee or clothes.",
    "- {amount} already includes its currency sign.",
    "- No jokes about health, debt, law, faith, alcohol, drugs, gambling, sex, children, politics, governments or appearance.",
    "- Start each line differently, and never copy the topic's own sentence.",
    "- At most 100 characters in English. At most one emoji, and usually none.",
    "- Give the same joke in all four languages, rewritten so it is funny to that reader rather than translated word for word.",
    '- fr-CA addresses the reader as "vous", in gender-neutral wording. zh-Hans and zh-Hant use 你 (你们/你們 for a group).',
    "- Write new jokes, not rewordings. These already exist:",
    ...existing.map((line) => `  ${line}`),
  ].join("\n");
}

const placeholdersIn = (text: string) =>
  [...text.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]).sort();
const plain = (text: string) =>
  text
    .replace(/\{[^{}]*\}/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

/** Why a draft cannot be used, or null. Whether it is funny is for a person to judge. */
export function ideaProblem(idea: Omit<NoteIdea, "approved">, existing: string[]): string | null {
  const topic = TOPICS[idea.set].find(({ kind }) => kind === idea.kind);
  if (!topic) return "unknown topic";
  const wanted = [...topic.placeholders].sort().join();
  for (const locale of IDEA_LOCALES) {
    const text = idea.text[locale]?.trim();
    if (!text) return `${locale}: empty`;
    if (placeholdersIn(text).join() !== wanted) return `${locale}: wrong placeholders`;
    const words = text.replace(/\{[^{}]*\}/g, " ");
    // These mean something in message syntax, or in the monthly GitHub issue. A curly ’
    // is safe.
    if (/[{}<>'#|\n@`*[\]]/.test(words)) return `${locale}: unsafe character`;
    if (text.length > 160) return `${locale}: too long`;
    if (topic.must && !text.includes(topic.must[locale])) return `${locale}: missing comparison`;
    // "30 days" is the one number a topic states.
    if (/\d/.test(idea.kind === "spot" ? words.replace(/30/g, "") : words))
      return `${locale}: invented number`;
    if (isSensitive(words)) return `${locale}: sensitive topic`;
  }
  if (existing.some((line) => plain(line) === plain(idea.text["en-CA"]))) return "already exists";
  return null;
}

export type NoteCatalog = {
  homeNotes: { lines: Record<string, string>; groupLines: Record<string, string> };
};
export const linesOf = (catalog: NoteCatalog, set: LineSet) =>
  set === "group" ? catalog.homeNotes.groupLines : catalog.homeNotes.lines;

/** Adds one approved idea to all four catalogs and returns its new line name. */
export function addIdea(idea: NoteIdea, catalogs: Record<IdeaLocale, NoteCatalog>): string {
  const used = Object.keys(linesOf(catalogs["en-CA"], idea.set))
    .filter((key) => key.startsWith(idea.kind))
    .map((key) => Number(key.slice(idea.kind.length)) || 0);
  const name = `${idea.kind}${Math.max(0, ...used) + 1}`;
  for (const locale of IDEA_LOCALES)
    linesOf(catalogs[locale], idea.set)[name] = idea.text[locale].trim();
  return name;
}
