import env from "@next/env";
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { LineSet } from "../src/lib/home-notes/extra-lines";
import type { NoteKind } from "../src/lib/home-notes/facts";
import {
  addIdea,
  IDEA_LOCALES,
  ideaProblem,
  ideaPrompt,
  linesOf,
  TOPICS,
  type IdeaLocale,
  type NoteCatalog,
  type NoteIdea,
} from "../src/lib/home-notes/ideas";

/** Drafts Home notes for a person to approve. See docs/home-notes.md.
 *   npm run notes:ideas             ask Claude and save drafts
 *   npm run notes:ideas -- --apply  add the drafts marked "approved": true
 * It never opens the database: only Sprout's own lines are sent. */
const MODEL = "claude-haiku-5-5";
const PER_TOPIC = 4;
const DRAFTS = ".local/home-note-ideas.json";
const EXTRA = "src/lib/home-notes/extra-lines.json";
const catalogPath = (locale: IdeaLocale) => `src/messages/${locale}.json`;

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
const catalogs = Object.fromEntries(
  IDEA_LOCALES.map((locale) => [locale, readJson<NoteCatalog>(catalogPath(locale))]),
) as Record<IdeaLocale, NoteCatalog>;
const drafts = existsSync(DRAFTS) ? readJson<NoteIdea[]>(DRAFTS) : [];

async function draft(client: Anthropic, set: LineSet): Promise<NoteIdea[]> {
  const existing = [
    ...Object.values(linesOf(catalogs["en-CA"], set)),
    ...drafts.filter((idea) => idea.set === set).map((idea) => idea.text["en-CA"]),
  ];
  const text = { type: "string" };
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: {
      effort: "medium",
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["jokes"],
          properties: {
            jokes: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["topic", "en", "fr", "zhHans", "zhHant"],
                properties: {
                  topic: { type: "string", enum: TOPICS[set].map(({ kind }) => kind) },
                  en: text,
                  fr: text,
                  zhHans: text,
                  zhHant: text,
                },
              },
            },
          },
        },
      },
    },
    messages: [{ role: "user", content: ideaPrompt(set, existing, PER_TOPIC) }],
  });
  if (response.stop_reason !== "end_turn")
    throw new Error(`${set}: Claude stopped early (${response.stop_reason}).`);
  const body = response.content.find((block) => block.type === "text");
  const { jokes } = JSON.parse(body?.type === "text" ? body.text : '{"jokes":[]}') as {
    jokes: { topic: NoteKind; en: string; fr: string; zhHans: string; zhHant: string }[];
  };
  const kept: NoteIdea[] = [];
  for (const { topic, en, fr, zhHans, zhHant } of jokes) {
    // Models often type a straight apostrophe, which message syntax treats as a quote.
    const clean = (value: string) => value.trim().replace(/'/g, "’");
    const idea = {
      set,
      kind: topic,
      text: {
        "en-CA": clean(en),
        "fr-CA": clean(fr),
        "zh-Hans": clean(zhHans),
        "zh-Hant": clean(zhHant),
      },
    };
    const problem = ideaProblem(idea, [...existing, ...kept.map((item) => item.text["en-CA"])]);
    if (problem) console.log(`rejected (${problem}): ${en}`);
    else kept.push({ ...idea, approved: false });
  }
  return kept;
}

async function main() {
  if (process.argv.includes("--apply")) {
    const approved = drafts.filter((idea) => idea.approved);
    const extra = readJson<Record<LineSet, Partial<Record<NoteKind, string[]>>>>(EXTRA);
    for (const idea of approved) {
      // Checked again, because approving often includes editing the words.
      const problem = ideaProblem(idea, Object.values(linesOf(catalogs["en-CA"], idea.set)));
      if (problem) throw new Error(`${problem}: ${idea.text["en-CA"]}`);
      (extra[idea.set][idea.kind] ??= []).push(addIdea(idea, catalogs));
    }
    for (const locale of IDEA_LOCALES) writeJson(catalogPath(locale), catalogs[locale]);
    writeJson(EXTRA, extra);
    if (drafts.length)
      writeJson(
        DRAFTS,
        drafts.filter((idea) => !idea.approved),
      );
    console.log(
      `Added ${approved.length} lines. Run npx prettier --write ${EXTRA}, then the tests.`,
    );
    return;
  }
  env.loadEnvConfig(process.cwd());
  const client = new Anthropic();
  const found = (await Promise.all([draft(client, "personal"), draft(client, "group")])).flat();
  mkdirSync(".local", { recursive: true });
  writeJson(DRAFTS, [...drafts, ...found]);
  for (const idea of found) console.log(`${idea.set} ${idea.kind}: ${idea.text["en-CA"]}`);
  console.log(`\nSaved ${found.length} drafts to ${DRAFTS}. Set "approved": true on the keepers.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
