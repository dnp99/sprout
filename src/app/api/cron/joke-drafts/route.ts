import Anthropic from "@anthropic-ai/sdk";
import { isCronRequest } from "@/lib/cron";
import { draftIdeas } from "@/lib/home-notes/draft-ideas";
import { linesOf } from "@/lib/home-notes/ideas";
import { issueSection } from "@/lib/home-notes/ideas-issue";
import { badRequest, serverError, serviceUnavailable, unauthorized } from "@/lib/http";
import english from "@/messages/en-CA.json";

export const maxDuration = 60;
/** Longer answers run past the time limit: four per topic took up to a minute. */
const PER_TOPIC = 2;

/** One half of the monthly joke issue, as Markdown. The workflow asks for each ledger
 * separately so that each answer fits the time limit. It reads no user data. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return unauthorized();
  const set = new URL(request.url).searchParams.get("set");
  if (set !== "personal" && set !== "group") return badRequest("Unknown set.");
  if (!process.env.ANTHROPIC_API_KEY) return serviceUnavailable("Jokes are not configured.");
  try {
    const client = new Anthropic({ timeout: 55_000, maxRetries: 0 });
    const { kept } = await draftIdeas(client, set, Object.values(linesOf(english, set)), PER_TOPIC);
    if (!kept.length) return serverError("No usable jokes this time.");
    return new Response(issueSection(set, kept), {
      headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" },
    });
  } catch (error) {
    console.error("Joke drafting failed:", error);
    return serverError("Joke drafting failed.");
  }
}
