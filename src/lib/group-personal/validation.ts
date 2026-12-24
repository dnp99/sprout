import { GroupError, id, object } from "@/lib/groups/validation";
import type { PersonalPrefs } from "./dto";

const flag = (v: unknown) => {
  if (typeof v !== "boolean") throw new GroupError("Invalid option.");
  return v;
};

/** Group Settings → "My Personal ledger". Category ownership is checked in the
 * repository, under the member's own session. */
export function parsePersonalPrefs(value: unknown): PersonalPrefs {
  const o = object(value);
  return {
    showOption: flag(o.showOption),
    lastChecked: flag(o.lastChecked),
    addFromOthers: flag(o.addFromOthers),
    defaultCategoryId: o.defaultCategoryId == null ? null : id(o.defaultCategoryId),
  };
}

/** Notices listed, and so dismissed, at once. */
export const MAX_NOTICES = 50;

export function parseNoticeIds(value: unknown): string[] {
  const ids = object(value).ids;
  if (!Array.isArray(ids) || ids.length > MAX_NOTICES) throw new GroupError("Invalid notices.");
  return ids.map(id);
}
