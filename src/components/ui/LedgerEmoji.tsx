"use client";

import { DEFAULT_GROUP_EMOJI, splitGroupName } from "@/lib/groups/group-name";
import { DEFAULT_PERSONAL_EMOJI } from "@/lib/user/personal-emoji";
import { useStore } from "@/state/store";

/** Decorative: callers show or announce the space's name beside it. */
function LedgerEmoji({ emoji, size }: { emoji: string; size: number }) {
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
    <LedgerEmoji emoji={splitGroupName(name ?? "").emoji ?? DEFAULT_GROUP_EMOJI} size={size} />
  );
}

/** The signed-in person's icon for their Personal space. */
export function PersonalEmoji({ size = 16 }: { size?: number }) {
  const emoji = useStore((s) => s.user.personalEmoji);
  return <LedgerEmoji emoji={emoji ?? DEFAULT_PERSONAL_EMOJI} size={size} />;
}
