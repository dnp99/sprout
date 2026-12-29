import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { GroupMember } from "@/lib/groups/dto";
import { GroupMembersLine } from "./GroupMembersLine";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count: number }) => `${key}:${values?.count}`,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ user: { id: "alex" } }),
}));

const member = (name: string, status = "active"): GroupMember => ({
  id: name,
  name,
  status,
  role: "member",
  userId: null,
});
function read(names: GroupMember[] | undefined, name?: string) {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(<GroupMembersLine members={names} name={name} />);
  return {
    initials: [...host.querySelectorAll(".group-member-initial")].map((n) => n.textContent),
    text: host.textContent,
    spoken: host.querySelector(".sr-only")?.textContent,
  };
}

it("shows active members, the group's name without its emoji, and the count", () => {
  const line = read([member("Alex"), member("taylor"), member("Sam", "former")], "🏖️ Beach Trip");
  expect(line.initials).toEqual(["A", "T"]);
  expect(line.text).toContain("Beach Trip");
  expect(line.text).not.toContain("🏖️");
  expect(line.text).toContain("memberCount:2");
  expect(line.spoken).toBe(": Alex, taylor");
});

it("caps the circles, and never spends one on +1", () => {
  const people = ["Alex", "Blake", "Casey", "Drew", "Eli"].map((name) => member(name));
  expect(read(people.slice(0, 4)).initials).toEqual(["A", "B", "C", "D"]);
  expect(read(people).initials).toEqual(["A", "B", "C", "+2"]);
});

it("names the group while its members are still loading", () => {
  expect(read(undefined, "Maple House")).toMatchObject({ initials: [], text: "Maple House" });
});

it("lists the active members when pressed, and stays plain text on a group card", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const people = [
    { ...member("Alex"), role: "owner", userId: "alex" },
    member("Taylor"),
    member("Sam", "former"),
  ];
  act(() => root.render(<GroupMembersLine members={people} />));
  expect(host.querySelector("button")).toBeNull();
  act(() => root.render(<GroupMembersLine members={people} canOpen />));
  act(() => host.querySelector("button")!.click());
  const rows = [...document.querySelectorAll('[role="dialog"] li')].map((row) => row.textContent);
  expect(rows).toEqual(["AAlexyou:undefinedowner:undefined", "TTaylormember:undefined"]);
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
