import { refundFamily } from "@/lib/groups/ai-category-plan";
import { ledgerFilterParams, type GroupLedgerFilters } from "@/lib/groups/search";
import { groupToday } from "@/lib/groups/navigation";
import type { GroupListItem, GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import type { AppStore } from "./types";
import type { PersonalShareResult } from "@/lib/group-personal/dto";

export type GroupWriteTarget = Pick<GroupListItem, "id" | "revision">;

export interface GroupState {
  groupMonths: Record<string, string>;
  groupList: GroupListItem[];
  /** The list has loaded once this session, so empty means "no groups". */
  groupListReady: boolean;
  groupData: GroupSnapshot | null;
  groupLoading: boolean;
  groupError: string | null;
  /** Records being deleted, or deleted since the last snapshot. */
  groupHiddenIds: string[];
  hideGroupEntries: (ids: string[]) => void;
  /** Bring records back after their deletion failed. */
  showGroupEntries: (ids: string[]) => void;
  loadGroupList: () => Promise<void>;
  loadGroup: (
    id: string,
    month: string,
    page?: number,
    filters?: GroupLedgerFilters,
    background?: boolean,
  ) => Promise<void>;
  clearGroup: () => void;
  saveGroup: (
    operation: GroupOperation,
    /** A group id means its newest known revision when the request is sent. */
    destination?: GroupWriteTarget | string,
  ) => Promise<GroupSaveResult>;
  /** Change one record's category. Its expense and refunds always move together,
   * against the newest loaded versions. Reload the group afterwards. */
  setGroupEntryCategory: (entryId: string, categoryId: string | null) => Promise<void>;
}
/** What a group write returns; personalShare reports plan-036 effects on the
 * signed-in member's own Personal ledger. */
export type GroupSaveResult = {
  id?: string;
  token?: string;
  /** Existing records a saved rule recategorized. */
  applied?: number;
  personalShare?: PersonalShareResult;
};
export class GroupApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: { duplicateIds?: string[] },
  ) {
    super(message);
  }
}
export async function groupFetch<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  });
  const data = await res.json();
  if (!res.ok)
    throw new GroupApiError(data.error ?? "Unable to reach group.", res.status, data.details);
  return data as T;
}
/** One group's current records and rules, without changing what is on screen. */
export function readGroup(id: string, signal?: AbortSignal) {
  return groupFetch<GroupSnapshot>(
    `/api/groups/${id}?month=${groupToday().slice(0, 7)}`,
    undefined,
    signal,
  );
}
/** Request generations prevent a late group/account response repainting another
 * context. Failed network writes retain their mutation identity for safe retry. */
export function groupSlice(
  set: (patch: Partial<AppStore>) => void,
  get: () => AppStore,
): GroupState {
  let generation = 0,
    controller: AbortController | undefined;
  let loadedScope: string | undefined;
  let listRequest: { user: string; promise: Promise<void> } | undefined;
  let listGeneration = 0;
  const pending = new Map<string, { mutationId: string; revision: number }>();
  return {
    groupMonths: {},
    groupList: [],
    groupListReady: false,
    groupData: null,
    groupLoading: false,
    groupError: null,
    groupHiddenIds: [],
    hideGroupEntries: (ids) =>
      set({ groupHiddenIds: [...new Set([...get().groupHiddenIds, ...ids])] }),
    showGroupEntries: (ids) =>
      set({ groupHiddenIds: get().groupHiddenIds.filter((id) => !ids.includes(id)) }),
    clearGroup: () => {
      generation++;
      loadedScope = undefined;
      listGeneration++;
      listRequest = undefined;
      controller?.abort();
      pending.clear();
      set({
        groupData: null,
        groupError: null,
        groupLoading: false,
        groupList: [],
        groupListReady: false,
        groupMonths: {},
        groupHiddenIds: [],
      });
    },
    loadGroupList: () => {
      const user = get().user.id;
      // Shells and the directory may mount together. Share only the in-flight
      // request, never a persisted membership cache or another session's data.
      if (listRequest?.user === user) return listRequest.promise;
      const seq = ++listGeneration;
      const promise = (async () => {
        try {
          const data = await groupFetch<{ groups: GroupListItem[] }>("/api/groups");
          if (seq === listGeneration && get().user.id === user && get().flowStep === "done")
            set({ groupList: data.groups, groupListReady: true });
        } catch (error) {
          if (
            seq === listGeneration &&
            error instanceof GroupApiError &&
            error.status === 401 &&
            get().user.id === user
          )
            get().clearSessionState();
          throw error;
        } finally {
          if (seq === listGeneration) listRequest = undefined;
        }
      })();
      listRequest = { user, promise };
      return promise;
    },
    loadGroup: async (id, month, page = 0, filters = {}, background = false) => {
      // Polls must never abort or cover a foreground navigation request.
      if (background && get().groupLoading) return;
      const scope = `${id}:${month}:${page}:${ledgerFilterParams(filters)}`;
      const silent = background && loadedScope === scope && get().groupData?.group.id === id;
      controller?.abort();
      controller = new AbortController();
      const seq = ++generation,
        user = get().user.id;
      set({
        groupMonths: { ...get().groupMonths, [id]: month },
        groupLoading: !silent,
        groupError: null,
        ...(get().groupData?.group.id !== id ? { groupData: null } : {}),
      });
      try {
        const query = ledgerFilterParams(filters);
        query.set("month", month);
        query.set("page", String(page));
        const data = await groupFetch<GroupSnapshot>(
          `/api/groups/${id}?${query}`,
          undefined,
          controller.signal,
        );
        if (seq === generation && get().user.id === user && get().flowStep === "done") {
          loadedScope = scope;
          set({ groupData: data, groupLoading: false });
        }
      } catch (e) {
        if (seq !== generation) return;
        if (e instanceof Error && e.name === "AbortError") return;
        if (e instanceof GroupApiError && e.status === 401 && get().user.id === user) {
          get().clearSessionState();
          return;
        }
        if (silent && !(e instanceof GroupApiError && [401, 403, 404].includes(e.status))) return;
        set({
          groupLoading: false,
          groupError: e instanceof Error ? e.message : "Unable to load group.",
          ...(e instanceof GroupApiError && [401, 403, 404].includes(e.status)
            ? { groupData: null }
            : {}),
        });
      }
    },
    saveGroup: async (operation, target = get().groupData?.group) => {
      const visible = get().groupData?.group;
      const destination =
        typeof target !== "string"
          ? target
          : visible?.id === target
            ? visible
            : get().groupList.find((group) => group.id === target);
      // A composer can target a group without replacing the visible workspace snapshot.
      if (!destination || get().flowStep !== "done") throw new Error("Reload the selected group.");
      const user = get().user.id,
        signature = JSON.stringify({ id: destination.id, operation });
      if (!pending.has(signature))
        pending.set(signature, { mutationId: crypto.randomUUID(), revision: destination.revision });
      const receipt = pending.get(signature)!;
      try {
        const result = await groupFetch<GroupSaveResult>(`/api/groups/${destination.id}`, {
          ...operation,
          mutationId: receipt.mutationId,
          revision: receipt.revision,
        });
        pending.delete(signature);
        if (get().user.id !== user) throw new Error("Account changed. Reload before continuing.");
        return result;
      } catch (e) {
        if (e instanceof GroupApiError) pending.delete(signature);
        if (e instanceof GroupApiError && e.status === 401 && get().user.id === user) {
          get().clearSessionState();
        }
        throw e;
      }
    },
    setGroupEntryCategory: async (entryId, categoryId) => {
      const data = get().groupData;
      const family = data && refundFamily(data.reportEntries ?? data.entries, entryId);
      if (!data || !family?.length) throw new Error("Reload the selected group.");
      const user = get().user.id;
      try {
        await groupFetch(`/api/groups/${data.group.id}/bulk`, {
          action: "category",
          categoryId,
          entries: family.map(({ id, version }) => ({ id, version })),
          revision: data.group.revision,
          mutationId: crypto.randomUUID(),
        });
      } catch (e) {
        if (e instanceof GroupApiError && e.status === 401 && get().user.id === user)
          get().clearSessionState();
        throw e;
      }
    },
  };
}
