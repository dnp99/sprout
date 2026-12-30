import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { AccountEmoji, GroupEmoji, PersonalEmoji } from "./LedgerEmoji";

const settings = vi.hoisted(() => ({ icons: "emoji", personalEmoji: null as string | null }));
vi.mock("@/state/provider", () => ({ useCategoryIcons: () => settings.icons }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ user: settings }),
}));

beforeEach(() => {
  settings.icons = "emoji";
  settings.personalEmoji = null;
});

it("shows each space's emoji, and a plain figure for Account", () => {
  settings.personalEmoji = "🐱";
  expect(renderToStaticMarkup(<PersonalEmoji />)).toContain("🐱");
  expect(renderToStaticMarkup(<GroupEmoji name="🏠 Maple House" />)).toContain("🏠");
  expect(renderToStaticMarkup(<AccountEmoji />)).toContain("👤");
});

it("draws line icons for people who chose them, whatever the emoji", () => {
  settings.icons = "line";
  settings.personalEmoji = "🐱";
  expect(renderToStaticMarkup(<PersonalEmoji />)).toContain("lucide-paw-print");
  expect(renderToStaticMarkup(<GroupEmoji name="Maple House" />)).toContain("lucide-users-round");
  expect(renderToStaticMarkup(<AccountEmoji />)).toContain("lucide-user-round");
  // No line icon matches these, and a space is always named beside its icon.
  settings.personalEmoji = "🥷";
  expect(renderToStaticMarkup(<PersonalEmoji />)).toContain("lucide-user-round");
  expect(renderToStaticMarkup(<GroupEmoji name="🦊 Maple House" />)).toContain(
    "lucide-users-round",
  );
});
