import type { StoreApi } from "zustand/vanilla";
import { createIncomeSourceApi, deleteIncomeSourceApi, updateIncomeSourceApi } from "@/lib/api";
import type { AppStore } from "./types";

/** Return the committed identity for drafts that add and select a source in place. */
export function incomeSourceActions(
  set: StoreApi<AppStore>["setState"],
  get: StoreApi<AppStore>["getState"],
  load: () => Promise<unknown>,
): Pick<AppStore, "saveIncomeSource" | "removeIncomeSource"> {
  return {
    saveIncomeSource: async (input, id) => {
      const userId = get().user.id;
      const source = id
        ? await updateIncomeSourceApi(id, input)
        : await createIncomeSourceApi(input);
      if (get().user.id === userId) {
        // The saved source is immediately available even if the summary refresh fails.
        set((state) => ({
          incomeSources: id
            ? state.incomeSources.map((row) => (row.id === id ? source : row))
            : [...state.incomeSources, source],
        }));
        await load();
      }
      return source.id;
    },
    removeIncomeSource: async (id) => {
      await deleteIncomeSourceApi(id);
      await load();
    },
  };
}
