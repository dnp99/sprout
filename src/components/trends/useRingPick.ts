import type { PieSlice } from "@/lib/pie-slices";
import { useChartPick } from "./useChartPick";

/** One pick shared by a ring and its list, so pointing at either marks the same thing in both. */
export function useRingPick(slices: PieSlice[]) {
  const pick = useChartPick<number>();
  const pickedKey = pick.picked === null ? null : (slices[pick.picked]?.key ?? null);
  /** Props for a list row. One gathered into "Everything else" has no slice to mark. */
  const linkRow = (key: string) => {
    const index = slices.findIndex((slice) => slice.key === key);
    if (index < 0) return {};
    return { "data-picked": pickedKey === key ? "" : undefined, ...pick.pointProps(index) };
  };
  return { pick, linkRow };
}

export type RingPick = ReturnType<typeof useRingPick>;
