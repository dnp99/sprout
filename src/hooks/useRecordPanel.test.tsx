// @vitest-environment jsdom
import { act, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useOpenRecord, useRecordSteps } from "./useRecordPanel";

type Row = { id: string; name: string };
let root: Root;
let view: ReturnType<typeof useOpenRecord<Row>> & ReturnType<typeof useRecordSteps>;
const onOpen = vi.fn();
function Probe({ rows, ids, openId }: { rows: Row[]; ids: string[]; openId: string | null }) {
  const open = useOpenRecord({ openId, find: (id) => rows.find((row) => row.id === id), onOpen });
  const steps = useRecordSteps(ids, open.record?.id ?? null);
  useLayoutEffect(() => {
    view = { ...open, ...steps };
  });
  return null;
}
const rows = ["a", "b", "c"].map((id) => ({ id, name: id }));
const show = (openId: string | null, ids = ["a", "b", "c"], from = rows) =>
  act(() => root.render(<Probe rows={from} ids={ids} openId={openId} />));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onOpen.mockClear();
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("steps through the list and stops at its ends", () => {
  show("a");
  expect([view.previous, view.next]).toEqual([undefined, "b"]);
  show("c");
  expect([view.previous, view.next]).toEqual(["b", undefined]);
});

it("keeps its place when a saved change takes the record out of the list", () => {
  show("b");
  show("b", ["a", "c"]);
  expect([view.previous, view.next]).toEqual(["a", "c"]);
  show("b", []);
  expect([view.previous, view.next]).toEqual([undefined, undefined]);
});

it("has no steps for a record that was never listed", () => {
  show("b", ["a", "c"]);
  expect([view.previous, view.next]).toEqual([undefined, undefined]);
});

it("holds an unsaved draft until it is discarded or kept", () => {
  show("a");
  act(() => view.setDirty(true));
  // A refresh behind the draft leaves the record it started from.
  show("a", undefined, [{ id: "a", name: "renamed" }, ...rows.slice(1)]);
  expect(view.record!.name).toBe("a");
  show("b");
  expect([view.record!.id, view.leaving]).toEqual(["a", true]);
  view.keep();
  expect(onOpen).toHaveBeenCalledWith("a");
  act(() => view.discard());
  expect([view.record!.id, view.leaving]).toEqual(["b", false]);
  act(() => view.setDirty(true));
  show(null);
  expect(view.leaving).toBe(true);
  act(() => view.discard());
  expect(view.record).toBeNull();
});
