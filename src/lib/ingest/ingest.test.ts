import { beforeEach, expect, it, vi } from "vitest";
import { resolveCapture } from "./capture";
import { ingestTransaction } from "./ingest";
import { captureToday } from "./today";

const zone = vi.hoisted(() => ({ rows: [] as { timeZone: string }[] }));
const createTransaction = vi.hoisted(() => vi.fn());
vi.mock("@/db", () => ({
  getDb: () => ({ select: () => ({ from: () => ({ where: async () => zone.rows }) }) }),
}));
vi.mock("@/lib/transactions/repository", () => ({
  createTransaction,
  findTransactionByExternalId: vi.fn(),
}));
vi.mock("./resolve", () => ({ resolveMerchantCategory: async () => null }));

// 8:30 pm on Dec 19 in Toronto, 5:30 pm in Vancouver, already Dec 20 in UTC.
const EVENING = new Date("2026-12-20T01:30:00Z");
beforeEach(() => {
  zone.rows = [];
  createTransaction.mockReset();
});

it("resolves today and yesterday in the sender's evening", async () => {
  const today = await captureToday("u1", EVENING);
  expect(today).toBe("2026-12-19");
  expect((await resolveCapture("coffee 5 today", today)).occurredAt).toBe("2026-12-19");
  expect((await resolveCapture("coffee 5 yesterday", today)).occurredAt).toBe("2026-12-18");
});

it("uses the saved time zone and survives an unusable one", async () => {
  zone.rows = [{ timeZone: "Asia/Tokyo" }];
  expect(await captureToday("u1", EVENING)).toBe("2026-12-20");
  zone.rows = [{ timeZone: "Not/AZone" }];
  expect(await captureToday("u1", EVENING)).toBe("2026-12-19");
});

it("stores undated and date-only captures at noon on the right day", async () => {
  vi.useFakeTimers({ now: EVENING });
  const input = { merchant: "Coffee", amountCents: -500, source: "siri" };
  await ingestTransaction("u1", input);
  await ingestTransaction("u1", { ...input, occurredAt: "2026-12-18" });
  vi.useRealTimers();
  expect(createTransaction.mock.calls.map(([, row]) => row.occurredAt)).toEqual([
    "2026-12-19T12:00:00.000Z",
    "2026-12-18T12:00:00.000Z",
  ]);
});
