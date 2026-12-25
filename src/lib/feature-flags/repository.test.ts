// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasFeature } from "./repository";

vi.mock("@/db", () => ({
  getDb: () => {
    throw new Error("connection failed for user-123");
  },
}));
afterEach(() => vi.restoreAllMocks());

describe("hasFeature", () => {
  it("is off, without logging personal values, when the database fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(hasFeature("bank_sync", "user-123")).resolves.toBe(false);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("user-123");
  });
});
