import { beforeEach, expect, it, vi } from "vitest";
import { groupCategories, groupIncomeSources } from "@/db/schema";
import type { GroupEntry } from "./dto";
import type { GroupTx, MemberRow } from "./context";
import type { EntryInput } from "./validation";
import { saveEntry } from "./entries";

const mocks = vi.hoisted(() => ({ ledger: vi.fn(), values: vi.fn() }));
vi.mock("./context", () => ({ ledger: mocks.ledger, activity: vi.fn() }));
vi.mock("./merchant-rules", () => ({ readGroupRules: async () => [] }));
vi.mock("./split-edits", () => ({ reviewSplitEdit: vi.fn() }));
const actor = { id: "alex" } as MemberRow;
const draft = (patch: Partial<EntryInput> = {}): EntryInput => ({
  kind: "expense",
  amountCents: 1200,
  merchant: "Maple Market",
  note: "",
  occurredOn: "2026-11-02",
  categoryId: null,
  payerId: null,
  refundOf: null,
  settlement: false,
  splitMethod: "equal",
  participants: [],
  reason: "",
  ...patch,
});
function database(sourceAvailable = true) {
  return {
    select: () => ({
      from: (table: unknown) => ({
        where: async () =>
          table === groupCategories
            ? [{ id: "groceries", archived: false }]
            : table === groupIncomeSources && sourceAvailable
              ? [{ id: "freelance" }]
              : [],
      }),
    }),
    insert: () => ({ values: mocks.values }),
  } as unknown as GroupTx;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.ledger.mockResolvedValue({ entries: [] });
  mocks.values.mockReturnValue({ returning: async () => [{ id: "saved" }] });
});
it("rejects an uncategorized manual expense before insertion", async () => {
  await expect(saveEntry(database(), "group", actor, draft(), true)).rejects.toThrow(
    "Choose a category",
  );
  expect(mocks.values).not.toHaveBeenCalled();
});
it("saves an income source and ignores an expense category from an older client", async () => {
  await saveEntry(
    database(),
    "group",
    actor,
    draft({ kind: "income", categoryId: "groceries", incomeSourceId: "freelance" }),
    true,
  );
  expect(mocks.values).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "income",
      categoryId: null,
      incomeSourceId: "freelance",
      amountCents: 1200,
    }),
  );
});
it("allows unassigned income and rejects a source outside the active group", async () => {
  await expect(
    saveEntry(database(), "group", actor, draft({ kind: "income" }), true),
  ).resolves.toEqual({ id: "saved" });
  await expect(
    saveEntry(
      database(false),
      "group",
      actor,
      draft({
        kind: "income",
        incomeSourceId: "outside",
      }),
      true,
    ),
  ).rejects.toThrow("Choose an income source from this group");
  expect(mocks.values).toHaveBeenCalledTimes(1);
});
it("checks the inherited refund category rather than trusting the supplied category", async () => {
  mocks.ledger.mockResolvedValue({
    entries: [
      {
        id: "original",
        kind: "expense",
        amountCents: -5000,
        occurredOn: "2026-11-01",
        categoryId: null,
        settlement: false,
      },
    ] as GroupEntry[],
  });
  await expect(
    saveEntry(
      database(),
      "group",
      actor,
      draft({ kind: "refund", refundOf: "original", categoryId: "groceries" }),
      true,
    ),
  ).rejects.toThrow("Choose a category");
  expect(mocks.values).not.toHaveBeenCalled();
});
it("preserves the recurring generation path's uncategorized review policy", async () => {
  await expect(saveEntry(database(), "group", actor, draft())).resolves.toEqual({ id: "saved" });
});
