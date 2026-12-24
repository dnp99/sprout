import { expect, it } from "vitest";
import type { GroupSnapshot } from "./dto";
import { withoutEntries } from "./hidden-entries";

const rows = [{ id: "a" }, { id: "b" }];
const data = { entries: rows, reportEntries: rows, totalEntries: 2 } as unknown as GroupSnapshot;

it("removes hidden records from every list and the count", () => {
  const next = withoutEntries(data, ["a", "elsewhere"]);
  expect(next.entries).toEqual([{ id: "b" }]);
  expect(next.reportEntries).toEqual([{ id: "b" }]);
  expect(next.totalEntries).toBe(1);
});
it("keeps the same snapshot when nothing in it is hidden", () => {
  expect(withoutEntries(data, ["elsewhere"])).toBe(data);
});
