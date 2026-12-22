import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ begin: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/auth/google", () => ({ googleConfig: mock.config }));
vi.mock("@/lib/auth/google-flow", () => ({ beginGoogleFlow: mock.begin }));
import { GET } from "./route";

const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth?state=flow";
const start = async (host: string) =>
  (
    await GET(new Request("https://internal.example/api/auth/google/start", { headers: { host } }))
  ).headers.get("location");
beforeEach(() => {
  vi.resetAllMocks();
  mock.config.mockReturnValue({ origin: "https://www.sprout.example" });
  mock.begin.mockResolvedValue(GOOGLE);
});

it("goes straight to Google from the configured address, with or without www", async () => {
  expect(await start("www.sprout.example")).toBe(GOOGLE);
  expect(await start("sprout.example")).toBe(GOOGLE);
});
it("moves to the configured address before setting the flow cookie", async () => {
  expect(await start("sprout-preview.vercel.app")).toBe(
    "https://www.sprout.example/api/auth/google/start",
  );
  expect(mock.begin).not.toHaveBeenCalled();
});
it("reports missing configuration", async () => {
  mock.config.mockReturnValue(null);
  const response = await GET(new Request("https://www.sprout.example/api/auth/google/start"));
  expect(response.status).toBe(503);
});
