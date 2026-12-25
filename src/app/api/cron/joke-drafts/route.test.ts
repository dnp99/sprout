import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const create = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));
const joke = {
  topic: "quiet",
  en: "{count} days. The till misses you.",
  fr: "{count} jours. La caisse s'ennuie.",
  zhHans: "{count} 天了，收银台想你了。",
  zhHant: "{count} 天了，收銀台想你了。",
};
const answer = (...jokes: object[]) => ({
  stop_reason: "end_turn",
  content: [{ type: "thinking" }, { type: "text", text: JSON.stringify({ jokes }) }],
});
const ask = (query = "?set=personal", secret = "test-secret") =>
  GET(
    new Request(`https://sprout.test/api/cron/joke-drafts${query}`, {
      headers: { authorization: `Bearer ${secret}` },
    }),
  );
beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "test-secret");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  create.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("asks Claude only for the scheduler, and only for a known set", async () => {
  expect((await ask(undefined, "wrong-secret")).status).toBe(401);
  expect((await ask("?set=all")).status).toBe(400);
  vi.stubEnv("CRON_SECRET", "");
  expect((await ask(undefined, "")).status).toBe(401);
  expect(create).not.toHaveBeenCalled();
});

it("answers with a checklist of the usable jokes", async () => {
  create.mockResolvedValue(answer(joke, { ...joke, en: "No placeholder." }));
  const response = await ask();
  expect(response.status).toBe(200);
  const text = await response.text();
  expect(text.match(/^- \[ \] /gm)).toHaveLength(1);
  expect(text).toContain("- [ ] **P1** {count} days. The till misses you.");
});

it("fails rather than opening an empty issue", async () => {
  create.mockResolvedValueOnce(answer()).mockRejectedValueOnce(new Error("down"));
  expect((await ask()).status).toBe(500);
  expect((await ask()).status).toBe(500);
});
