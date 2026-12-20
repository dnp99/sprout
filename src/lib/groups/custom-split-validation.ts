import { MAX_SHARE_PARTS } from "./custom-split";
import type { CustomSplit, CustomSplitMethod } from "./dto";
import { cents, GroupError, id, object } from "./validation";

/** Shape and bounds only: membership and totals need the group and the record. */
export function parseCustomSplit(value: unknown): CustomSplit {
  const o = object(value);
  if (!["percentage", "amount", "shares"].includes(String(o.method)))
    throw new GroupError("Choose percent, amount or shares.");
  const method = o.method as CustomSplitMethod;
  if (!Array.isArray(o.values) || !o.values.length || o.values.length > 100)
    throw new GroupError("Choose split members.");
  const values = o.values.map((v) => {
    const row = object(v);
    return { memberId: id(row.memberId), value: cents(row.value, true) };
  });
  if (new Set(values.map((v) => v.memberId)).size !== values.length)
    throw new GroupError("Duplicate split member.");
  if (method === "shares" && values.some((v) => v.value > MAX_SHARE_PARTS))
    throw new GroupError(`Use at most ${MAX_SHARE_PARTS} shares per member.`);
  return { method, values };
}
