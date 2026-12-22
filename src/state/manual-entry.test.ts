import { beforeEach, expect, it, vi } from "vitest";
import { createAppStore } from "./create-store";

const mocks = vi.hoisted(() => ({ post: vi.fn(), load: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  postTransaction: mocks.post,
}));
vi.mock("./personal-loader", () => ({ createPersonalLoader: () => ({ load: mocks.load }) }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.post.mockImplementation(async (input) => ({ id: "saved", ...input }));
});
it("blocks a missing category even when Personal commitAdd is called directly", async () => {
  const store = createAppStore({
    addMerchant: "Maple Market",
    addAmountCents: 1200,
    addCategoryId: "",
  });
  await store.getState().commitAdd();
  expect(mocks.post).not.toHaveBeenCalled();
});
it("sends only the selected income source for Personal income, even after picking an expense category", async () => {
  const store = createAppStore({
    addMode: "income",
    addMerchant: "Design project",
    addAmountCents: 2500,
    addCategoryId: "design",
    addIncomeSourceId: "freelance",
    addNote: "Project deposit",
  });
  await store.getState().commitAdd();
  expect(mocks.post).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "income",
      amountCents: 2500,
      categoryId: null,
      incomeSourceId: "freelance",
      note: "Project deposit",
    }),
  );
  store.getState().resetAdd();
  expect(store.getState().addCategoryId).toBe("");
  expect(store.getState().addNote).toBe("");
});

it("saves unassigned Personal income without any expense category", async () => {
  const store = createAppStore({ addMode: "income", addMerchant: "Interest", addAmountCents: 250 });
  await store.getState().commitAdd();
  expect(mocks.post).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "income",
      categoryId: null,
      incomeSourceId: null,
    }),
  );
});

it("saves an untouched date as the device's day, even once UTC has moved on", async () => {
  vi.stubEnv("TZ", "America/Toronto");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T04:18:00Z") });
  try {
    const draft = { addMerchant: "Maple Cafe", addAmountCents: 1000, addCategoryId: "coffee" };
    await createAppStore(draft).getState().commitAdd();
    expect(mocks.post).toHaveBeenLastCalledWith(
      expect.objectContaining({ occurredAt: "2026-12-21" }),
    );
    await createAppStore({ ...draft, addOccurredAt: "2026-12-19" })
      .getState()
      .commitAdd();
    expect(mocks.post).toHaveBeenLastCalledWith(
      expect.objectContaining({ occurredAt: "2026-12-19" }),
    );
  } finally {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});
