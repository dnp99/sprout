import env from "@next/env";
import Anthropic from "@anthropic-ai/sdk";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { draftIdeas } from "../src/lib/home-notes/draft-ideas";
import type { LineSet } from "../src/lib/home-notes/extra-lines";
import type { NoteKind } from "../src/lib/home-notes/facts";
import {
  addIdea,
  IDEA_LOCALES,
  ideaProblem,
  linesOf,
  type IdeaLocale,
  type NoteCatalog,
  type NoteIdea,
} from "../src/lib/home-notes/ideas";
import { tickedIdeas } from "../src/lib/home-notes/ideas-issue";

/** Drafts Home notes for a person to approve. See docs/home-notes.md.
 *   npm run notes:ideas             ask Claude and save drafts
 *   npm run notes:ideas -- --issue=12   take the ticked jokes from a monthly issue
 *   npm run notes:ideas -- --apply  add the drafts marked "approved": true
 * It never opens the database: only Sprout's own lines are sent. */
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

/** The ticked jokes of a monthly issue, saved as approved drafts. */
function takeIssue(number: string) {
  if (!/^\d+$/.test(number)) throw new Error("Use --issue=<number>.");
  const issue = JSON.parse(
    execFileSync("gh", ["issue", "view", number, "--json", "body,author"], { encoding: "utf8" }),
  ) as { body: string; author: { login: string } };
  // The repository is public, so anyone can open an issue that looks like ours.
  if (issue.author.login !== "app/github-actions")
    throw new Error(`Issue ${number} was not opened by the monthly job.`);
  const saved = new Set(drafts.map((idea) => idea.text["en-CA"]));
  const ticked = tickedIdeas(issue.body).filter((idea) => !saved.has(idea.text["en-CA"]));
  mkdirSync(".local", { recursive: true });
  writeJson(DRAFTS, [...drafts, ...ticked]);
  console.log(
    `Saved ${ticked.length} ticked jokes to ${DRAFTS}. Check translations, then --apply.`,
  );
}

const PER_TOPIC = 4;

async function main() {
  const issue = process.argv.find((arg) => arg.startsWith("--issue="));
  if (issue) return takeIssue(issue.slice(8));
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
  const results = await Promise.all(
    (["personal", "group"] as const).map((set) =>
      draftIdeas(
        client,
        set,
        [
          ...Object.values(linesOf(catalogs["en-CA"], set)),
          ...drafts.filter((idea) => idea.set === set).map((idea) => idea.text["en-CA"]),
        ],
        PER_TOPIC,
      ),
    ),
  );
  const found = results.flatMap(({ kept }) => kept);
  for (const line of results.flatMap(({ rejected }) => rejected)) console.log(`rejected ${line}`);
  mkdirSync(".local", { recursive: true });
  writeJson(DRAFTS, [...drafts, ...found]);
  for (const idea of found) console.log(`${idea.set} ${idea.kind}: ${idea.text["en-CA"]}`);
  console.log(`\nSaved ${found.length} drafts to ${DRAFTS}. Set "approved": true on the keepers.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
