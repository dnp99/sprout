import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { initialState } from "./initial";
import { groupSlice } from "./groups";
import type { AppStore } from "./types";
const response = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;
const snapshot = (id: string) => ({ group: { id, revision: 3 } });
function store() {
  return createStore<AppStore>()(
    (set, get) =>
      ({
        ...initialState(),
        ...groupSlice(set, get),
        clearSessionState: () => {
          get().clearGroup();
          set({ flowStep: "login" });
        },
        user: { ...initialState().user, id: "user-a" },
        flowStep: "done",
      }) as AppStore,
  );
}
beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
afterEach(() => vi.unstubAllGlobals());
it("retains explicit date bounds on later group search pages", async () => {
  const s = store();
  vi.mocked(fetch).mockResolvedValue(response(snapshot("a")));
  await s
    .getState()
    .loadGroup("a", "2026-10", 2, { scope: "all", dateFrom: "2026-02-01", dateTo: "2026-02-28" });
  const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]), "https://sprout.test");
  expect(url.searchParams.get("page")).toBe("2");
  expect(url.searchParams.get("from")).toBe("2026-02-01");
  expect(url.searchParams.get("to")).toBe("2026-02-28");
});
it("sends full-ledger filters with every requested page", async () => {
  const s = store();
  vi.mocked(fetch).mockResolvedValue(response(snapshot("a")));
  await s
    .getState()
    .loadGroup("a", "2026-10", 1, { query: "shop & delivery", payer: "shared", scope: "all" });
  const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]), "https://sprout.test");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    month: "2026-10",
    page: "1",
    q: "shop & delivery",
    payer: "shared",
    scope: "all",
  });
});
it("ignores a stale group response after context switching", async () => {
  const s = store();
  let resolveA!: (v: Response) => void;
  vi.mocked(fetch)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveA = resolve;
        }),
    )
    .mockResolvedValueOnce(response(snapshot("b")));
  const a = s.getState().loadGroup("a", "2026-10");
  await s.getState().loadGroup("b", "2026-10");
  resolveA(response(snapshot("a")));
  await a;
  expect(s.getState().groupData?.group.id).toBe("b");
});
it("clears household cache and ignores account-stale responses on logout", async () => {
  const s = store();
  let resolve!: (v: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const loading = s.getState().loadGroup("a", "2026-10");
  s.getState().clearGroup();
  s.setState({ flowStep: "login", user: { ...s.getState().user, id: "other" } });
  resolve(response(snapshot("a")));
  await loading;
  expect(s.getState().groupData).toBeNull();
});
it("uses the original mutation key and revision when a network write is retried", async () => {
  const s = store();
  s.setState({ groupData: snapshot("a") as AppStore["groupData"] });
  vi.mocked(fetch)
    .mockRejectedValueOnce(new TypeError("network"))
    .mockResolvedValueOnce(response({ id: "saved" }));
  const operation = { type: "settings" as const, name: "Household", archived: false };
  await expect(s.getState().saveGroup(operation)).rejects.toThrow("network");
  s.setState({
    groupData: {
      ...s.getState().groupData!,
      group: { ...s.getState().groupData!.group, revision: 4 },
    },
  });
  await s.getState().saveGroup(operation);
  const first = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)),
    second = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body));
  expect(first.mutationId).toBe(second.mutationId);
  expect(second.revision).toBe(3);
});
it("revoked access removes previously cached records", async () => {
  const s = store();
  s.setState({ groupData: snapshot("a") as AppStore["groupData"] });
  vi.mocked(fetch).mockResolvedValueOnce(response({ error: "Removed" }, 404));
  await s.getState().loadGroup("a", "2026-10");
  expect(s.getState().groupData).toBeNull();
  expect(s.getState().groupError).toBe("Removed");
});

it("returns an expired session to login and clears household data", async () => {
  const s = store();
  s.setState({ groupData: snapshot("a") as AppStore["groupData"] });
  vi.mocked(fetch).mockResolvedValueOnce(response({ error: "Please sign in" }, 401));
  await s.getState().loadGroup("a", "2026-10");
  expect(s.getState().flowStep).toBe("login");
  expect(s.getState().groupData).toBeNull();
});

it("sends an explicitly chosen mobile kind without changing default ledger queries", async () => {
  const s = store();
  vi.mocked(fetch).mockResolvedValue(response(snapshot("a")));
  await s.getState().loadGroup("a", "2026-10", 2, { kind: "income", payer: "shared" });
  const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]), "https://sprout.test");
  expect(url.searchParams.get("kind")).toBe("income");
  expect(url.searchParams.get("page")).toBe("2");
  expect(url.searchParams.get("payer")).toBe("shared");
});

it("shares concurrent membership requests but revalidates subsequent visits", async () => {
  const s = store();
  let resolve!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const first = s.getState().loadGroupList();
  const second = s.getState().loadGroupList();
  expect(first).toBe(second);
  expect(fetch).toHaveBeenCalledTimes(1);
  resolve(response({ groups: [{ id: "maple" }] }));
  await Promise.all([first, second]);
  expect(s.getState().groupList[0].id).toBe("maple");
  vi.mocked(fetch).mockResolvedValueOnce(response({ groups: [] }));
  await s.getState().loadGroupList();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(s.getState().groupList).toEqual([]);
});
it("does not restore membership from a request started before session clearing", async () => {
  const s = store();
  let resolve!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const request = s.getState().loadGroupList();
  s.getState().clearGroup();
  resolve(response({ groups: [{ id: "maple" }] }));
  await request;
  expect(s.getState().groupList).toEqual([]);
});
it("keeps same-scope background refreshes silent and preserves cached rows on a transient failure", async () => {
  const s = store();
  vi.mocked(fetch).mockResolvedValueOnce(response(snapshot("a")));
  await s.getState().loadGroup("a", "2026-10");
  let complete!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const refresh = s.getState().loadGroup("a", "2026-10", 0, {}, true);
  expect(s.getState().groupLoading).toBe(false);
  expect(s.getState().groupData?.group.id).toBe("a");
  complete(response({ group: { id: "a", revision: 4 } }));
  await refresh;
  expect(s.getState().groupData?.group.revision).toBe(4);
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
  await s.getState().loadGroup("a", "2026-10", 0, {}, true);
  expect(s.getState().groupData?.group.revision).toBe(4);
  expect(s.getState().groupError).toBeNull();
  let next!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        next = resolve;
      }),
  );
  const navigation = s.getState().loadGroup("a", "2026-10", 1);
  expect(s.getState().groupLoading).toBe(true);
  await s.getState().loadGroup("a", "2026-10", 1, {}, true);
  expect(fetch).toHaveBeenCalledTimes(4);
  next(response(snapshot("a")));
  await navigation;
});

it("writes to the composer destination without replacing the open group's snapshot", async () => {
  const s = store();
  s.setState({ groupData: snapshot("open") as AppStore["groupData"] });
  vi.mocked(fetch).mockResolvedValueOnce(response({ id: "saved" }));

  await expect(
    s.getState().saveGroup({ type: "incomeSource", name: "Wages" }, { id: "chosen", revision: 11 }),
  ).resolves.toEqual({ id: "saved" });

  const [path, request] = vi.mocked(fetch).mock.calls[0];
  expect(path).toBe("/api/groups/chosen");
  expect(JSON.parse(String(request?.body))).toMatchObject({
    type: "incomeSource",
    name: "Wages",
    revision: 11,
  });
  expect(s.getState().groupData?.group.id).toBe("open");
});
it("changes a record's category together with its refunds, at their loaded versions", async () => {
  const s = store();
  const entry = (id: string, version: number, refundOf: string | null, voidedAt?: string) => ({
    id,
    version,
    refundOf,
    voidedAt: voidedAt ?? null,
  });
  s.setState({
    groupData: {
      group: { id: "a", revision: 7 },
      entries: [],
      reportEntries: [
        entry("expense", 2, null),
        entry("refund", 1, "expense"),
        entry("removed", 0, "expense", "2026-10-02"),
        entry("other", 0, null),
      ],
    } as unknown as AppStore["groupData"],
  });
  vi.mocked(fetch).mockResolvedValue(response({ count: 2 }));
  await s.getState().setGroupEntryCategory("refund", "food");
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("/api/groups/a/bulk");
  expect(JSON.parse(String(init?.body))).toMatchObject({
    action: "category",
    categoryId: "food",
    revision: 7,
    entries: [
      { id: "expense", version: 2 },
      { id: "refund", version: 1 },
    ],
  });
});
