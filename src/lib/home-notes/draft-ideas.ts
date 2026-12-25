import type Anthropic from "@anthropic-ai/sdk";
import type { LineSet } from "./extra-lines";
import type { NoteKind } from "./facts";
import { ideaProblem, ideaPrompt, TOPICS, type NoteIdea } from "./ideas";

const MODEL = "claude-haiku-5-5";

/** Asks Claude for new lines and keeps the usable ones. `existing` is every English line
 * to avoid. Shared by the monthly job and `npm run notes:ideas`. */
export async function draftIdeas(
  client: Anthropic,
  set: LineSet,
  existing: string[],
  perTopic: number,
): Promise<{ kept: NoteIdea[]; rejected: string[] }> {
  const text = { type: "string" };
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: {
      effort: "low",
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
    messages: [{ role: "user", content: ideaPrompt(set, existing, perTopic) }],
  });
  if (response.stop_reason !== "end_turn")
    throw new Error(`${set}: Claude stopped early (${response.stop_reason}).`);
  const body = response.content.find((block) => block.type === "text");
  const { jokes } = JSON.parse(body?.type === "text" ? body.text : '{"jokes":[]}') as {
    jokes: { topic: NoteKind; en: string; fr: string; zhHans: string; zhHant: string }[];
  };
  const kept: NoteIdea[] = [];
  const rejected: string[] = [];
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
    if (problem) rejected.push(`${problem}: ${en}`);
    else kept.push({ ...idea, approved: false });
  }
  return { kept, rejected };
}
