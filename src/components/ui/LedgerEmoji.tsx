"use client";

import { UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { DEFAULT_GROUP_EMOJI, splitGroupName } from "@/lib/groups/group-name";
import { DEFAULT_PERSONAL_EMOJI } from "@/lib/user/personal-emoji";
import { useCategoryIcons } from "@/state/provider";
import { useStore } from "@/state/store";
import { entitySymbolForKey } from "./entity-symbol-catalog";

/** Decorative: callers show or announce the space's name beside it. People who chose line
 * icons in Appearance get one here too. `fallback` stands in for an emoji without its own:
 * unlike categories, a space is always named beside its icon. */
function LedgerEmoji({
  emoji,
  size,
  fallback,
}: {
  emoji: string;
  size: number;
  fallback: LucideIcon;
}) {
  const line = useCategoryIcons() === "line";
  if (line) {
    const Icon = entitySymbolForKey(emoji)?.Icon ?? fallback;
    return <Icon size={size} strokeWidth={2} className="shrink-0" aria-hidden="true" />;
  }
  return (
    <span
      aria-hidden="true"
      data-ledger-emoji=""
      className="inline-flex shrink-0 items-center justify-center leading-none"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.875) }}
    >
      {emoji}
    </span>
  );
}

/** A group's icon: the emoji its name starts with, or the shared default. */
export function GroupEmoji({ name, size = 16 }: { name?: string | null; size?: number }) {
  return (
    <LedgerEmoji
      emoji={splitGroupName(name ?? "").emoji ?? DEFAULT_GROUP_EMOJI}
      size={size}
      fallback={UsersRound}
    />
  );
}

/** The signed-in person's icon for their Personal space. */
export function PersonalEmoji({ size = 16 }: { size?: number }) {
  const emoji = useStore((s) => s.user.personalEmoji);
  return <LedgerEmoji emoji={emoji ?? DEFAULT_PERSONAL_EMOJI} size={size} fallback={UserRound} />;
}

/** The rail's Account menu. Always the plain figure: the person's own icon marks their
 * Personal space, and Account is the same in every space. */
export function AccountEmoji({ size = 16 }: { size?: number }) {
  return <LedgerEmoji emoji={DEFAULT_PERSONAL_EMOJI} size={size} fallback={UserRound} />;
}
