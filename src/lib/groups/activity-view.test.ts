import { expect, it } from "vitest";
import { activityView } from "./activity-view";
import { nextOwner } from "./succession";

const members = [
  { id: "a", name: "Alex" },
  { id: "t", name: "Taylor" },
];
const view = (action: string, entityId: string | null, detail: unknown = {}) => {
  const row = { id: "1", actorId: "a", action, entityId, detail, createdAt: new Date(0) };
  const { action: shown, subject } = activityView(row, members);
  return [shown, subject];
};

it("names the person, place or thing an event was about", () => {
  expect(view("removed", "t")).toEqual(["removed", "Taylor"]);
  expect(view("ownershipTransferred", "t")).toEqual(["ownershipTransferred", "Taylor"]);
  expect(
    view("entryEdited", "e", { before: { merchant: "Old" }, after: { merchant: "Maple Market" } }),
  ).toEqual(["entryEdited", "Maple Market"]);
  expect(view("entryVoided", "e", { before: { merchant: "Maple Market" } })[1]).toBe(
    "Maple Market",
  );
  expect(view("categoryDeleted", "c", { before: { name: "Pets" } })[1]).toBe("Pets");
  expect(view("repaymentAdded", "r", { after: { senderId: "a", recipientId: "t" } })[1]).toBe(
    "Alex → Taylor",
  );
});

it("says which setting changed", () => {
  const change = (before: object, after: object) => view("settingsChanged", "g", { before, after });
  expect(
    change({ name: "Home", archived: false }, { name: "Maple House", archived: false }),
  ).toEqual(["renamed", "Home → Maple House"]);
  expect(change({ name: "Home", archived: false }, { name: "Home", archived: true })).toEqual([
    "archived",
    "",
  ]);
  expect(change({ name: "Home", archived: true }, { name: "Home", archived: false })).toEqual([
    "reopened",
    "",
  ]);
  expect(change({ name: "Home", archived: false }, { name: "Home", archived: false })).toEqual([
    "settingsChanged",
    "",
  ]);
});

it("stays silent when an event recorded nothing, and never passes raw detail on", () => {
  expect(view("goalSaved", "g")[1]).toBe("");
  expect(view("bulkVoided", null, { before: [{ merchant: "Maple Market" }] })[1]).toBe("");
  expect(view("removed", "gone")[1]).toBe("");
  const row = {
    id: "1",
    actorId: null,
    action: "entryAdded",
    entityId: "e",
    detail: { reason: "Typo", after: {} },
    createdAt: new Date(0),
  };
  expect(activityView(row, members)).toEqual({
    id: "1",
    actorId: null,
    action: "entryAdded",
    subject: "",
    reason: "Typo",
    createdAt: "1970-01-01T00:00:00.000Z",
  });
});

it("hands a group to the longest-standing active member with an account", () => {
  const m = (id: string, day: number, patch = {}) => ({
    id,
    status: "active",
    userId: id as string | null,
    createdAt: new Date(day),
    ...patch,
  });
  const all = [
    m("owner", 1),
    m("left", 2, { status: "left" }),
    m("gone", 3, { userId: null }),
    m("late", 9),
    m("early", 5),
  ];
  expect(nextOwner(all, "owner")?.id).toBe("early");
  expect(nextOwner([m("owner", 1)], "owner")).toBeNull();
});
