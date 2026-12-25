import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import messages from "@/messages/en-CA.json";
import { GroupDetailsPanel } from "./GroupDetailsPanel";
import { GroupLeavePanel } from "./GroupLeavePanel";
import { GroupMembersPanel } from "./GroupMembersPanel";
import { useGroupConfirmation } from "./useGroupConfirmation";

vi.mock("@/state/store", () => ({
  useStore: (select: (state: { locale: string }) => unknown) => select({ locale: "en-CA" }),
}));

const member = (id: string, name: string, role = "member", status = "active") => ({
  id,
  name,
  role,
  status,
  userId: id,
});
const snapshot = (role: "owner" | "member", patch = {}) =>
  ({
    group: { id: "g", name: "Maple House", archivedAt: null, memberId: "me", role },
    members: [
      member("me", "Sam", role),
      member("a", "Alex", role === "owner" ? "member" : "owner"),
      member("t", "Taylor", "member", "removed"),
    ],
    balances: { me: 4500, a: -4500 },
    invites: [],
    nextOwnerId: role === "owner" ? "a" : null,
    ...patch,
  }) as unknown as GroupSnapshot;

let host: HTMLDivElement;
let root: Root;
const act$ = vi.fn<(op: GroupOperation) => Promise<{ id?: string; token?: string } | null>>();
const onLeave = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  act$.mockReset().mockResolvedValue({ id: "ok" });
  onLeave.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
function Panels({ data }: { data: GroupSnapshot }) {
  const { confirm, confirmation } = useGroupConfirmation();
  const [busy] = useState(false);
  const shared = { data, act: act$, busy, confirm };
  return (
    <>
      {confirmation}
      <GroupDetailsPanel {...shared} />
      <GroupMembersPanel {...shared} />
      <GroupLeavePanel {...shared} onLeave={onLeave} />
    </>
  );
}
const render = (data: GroupSnapshot) =>
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
        <Panels data={data} />
      </NextIntlClientProvider>,
    ),
  );
const dialog = () => document.querySelector('[role="alertdialog"]');
const click = async (label: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll("button")].find(
    (b) => b.getAttribute("aria-label") === label || b.textContent === label,
  );
  if (!found) throw new Error(`No button "${label}"`);
  await act(async () => found.click());
};

it.each([
  ["Remove: Alex", "Remove Alex?", "Balance: Owes $45.", "Remove", { type: "remove", id: "a" }],
  [
    "Make owner: Alex",
    "Make Alex the owner?",
    "only Alex can change it back",
    "Make owner",
    { type: "transfer", id: "a" },
  ],
])("asks before %s, and does nothing when cancelled", async (button, title, text, confirm, op) => {
  render(snapshot("owner"));
  await click(button);
  expect(dialog()!.textContent).toContain(title);
  expect(dialog()!.textContent).toContain(text);
  expect(act$).not.toHaveBeenCalled();
  await click("Cancel", dialog()!);
  expect(act$).not.toHaveBeenCalled();
  await click(button);
  await click(confirm, dialog()!);
  expect(act$).toHaveBeenCalledExactlyOnceWith(op);
});

it("tells members who can change what, and keeps owner controls away", () => {
  render(snapshot("member"));
  expect(host.textContent).not.toContain("rename the group");
  expect(host.textContent).toContain("Only the owner, Alex, can invite or remove people.");
  expect(host.textContent).toContain("Only the owner, Alex, can archive the group.");
  expect([...host.querySelectorAll("button")].map((b) => b.textContent)).toEqual([
    "👥",
    "Save",
    "Leave group",
  ]);
  render(snapshot("owner"));
  expect(host.textContent).not.toContain("Only the owner");
});

it("marks you, shows balances and folds former members away", () => {
  render(snapshot("owner"));
  expect(host.textContent).toContain("SamYouOwner · You’re owed $45");
  expect(host.textContent).toContain("Member · Owes $45");
  const former = host.querySelector("details")!;
  expect(former.open).toBe(false);
  expect(former.querySelector("summary")!.textContent).toBe("Former members (1)");
  expect(former.textContent).toContain("Taylor");
});

it("warns an owner what leaving does to the group", async () => {
  render(snapshot("owner"));
  await click("Leave group");
  expect(dialog()!.textContent).toContain("Alex becomes the owner.");
  await click("Cancel", dialog()!);
  render(snapshot("owner", { nextOwnerId: null }));
  await click("Leave group");
  expect(dialog()!.textContent).toContain("the group will be archived");
  await click("Leave group", dialog()!);
  expect(act$).toHaveBeenCalledExactlyOnceWith({ type: "leave" });
  expect(onLeave).toHaveBeenCalledOnce();
});

it("shows a new link only while it still works", async () => {
  act$.mockResolvedValue({ id: "i", token: "secret" });
  const invites = [{ id: "i", expiresAt: "2999-12-29T17:00:00Z", used: false, revoked: false }];
  render(snapshot("owner", { invites }));
  await click("Invite member");
  expect(host.textContent).toContain("Send invite link");
  expect(host.textContent).toContain("Invite link · expires Dec 29");
  render(snapshot("owner", { invites: [{ ...invites[0], revoked: true }] }));
  expect(host.textContent).not.toContain("Send invite link");
});

it.each(["owner", "member"] as const)("lets the %s change the emoji and name", async (role) => {
  render(snapshot(role));
  const trigger = () => host.querySelector('[aria-label="Choose group emoji"]')!;
  const pick = async (emoji: string) => {
    await click("Choose group emoji");
    await click(emoji, document.querySelector('[role="dialog"]')!);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(trigger().textContent).toBe(emoji);
    expect(host.querySelector("input")!.value).toBe("Maple House");
    await click("Save");
  };
  const save = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Save")!;
  expect(trigger().textContent).toBe("👥");
  expect(save().disabled).toBe(true);
  await pick("🏠");
  // The refresh after saving brings the new name back, so nothing is left to save.
  const group = snapshot(role).group;
  render(snapshot(role, { group: { ...group, name: "🏠 Maple House" } }));
  expect(save().disabled).toBe(true);
  await pick("👥");
  expect(act$.mock.calls.map(([op]) => op)).toEqual([
    { type: "settings", name: "🏠 Maple House", archived: false },
    { type: "settings", name: "Maple House", archived: false },
  ]);
});
