"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Split } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover } from "@/components/ui/Popover";
import type { GroupMember } from "@/lib/groups/dto";
import type { SplitBreakdown } from "@/lib/groups/split-breakdown";
import { GroupSplitBreakdown } from "./GroupSplitBreakdown";

export function GroupSplitPopover({
  breakdown,
  members,
  desktop,
  disabled,
}: {
  breakdown: SplitBreakdown;
  members: GroupMember[];
  desktop: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("groups");
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState<"closed" | "preview" | "pinned">("closed");
  const [position, setPosition] = useState<React.CSSProperties>({});
  const open = display !== "closed" && !disabled;
  const close = useCallback(() => setDisplay("closed"), []);

  // Ledger scrolling can move the row independently of its fixed popover.
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (!(event.target instanceof Node) || !panel.current?.contains(event.target)) close();
    };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  const show = (trigger: HTMLButtonElement, mode: "preview" | "pinned") => {
    const box = trigger.getBoundingClientRect();
    const width = Math.min(256, window.innerWidth - 16);
    const above = box.top - 8;
    const below = window.innerHeight - box.bottom - 8;
    const flip = below < Math.min(72 + breakdown.shares.length * 32, 240) && above > below;
    setPosition({
      width,
      left: Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8)),
      ...(flip ? { bottom: window.innerHeight - box.top } : { top: box.bottom }),
      maxHeight: Math.max(0, flip ? above : below),
    });
    setDisplay(mode);
  };

  return (
    <Popover open={open} onClose={close} className="shrink-0">
      <div
        onPointerLeave={(event) => {
          if (display === "preview" && !event.currentTarget.querySelector("button:focus-visible"))
            close();
        }}
      >
        <button
          type="button"
          aria-label={t("splitBreakdown")}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-describedby={open ? id : undefined}
          disabled={disabled}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && display === "closed")
              show(event.currentTarget, "preview");
          }}
          onFocus={(event) => {
            if (display === "closed" && event.currentTarget.matches(":focus-visible"))
              show(event.currentTarget, "preview");
          }}
          onBlur={(event) => {
            if (display === "preview" && !panel.current?.contains(event.relatedTarget)) close();
          }}
          onClick={(event) => {
            if (display === "pinned") close();
            else show(event.currentTarget, "pinned");
          }}
          className={`flex items-center justify-center rounded-[8px] text-muted hover:bg-track hover:text-ink disabled:opacity-45 ${desktop ? "h-9 w-8" : "h-11 w-11"}`}
        >
          <Split size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        {open && (
          <div
            ref={panel}
            id={id}
            style={position}
            tabIndex={display === "pinned" ? 0 : undefined}
            className="fixed z-[70] overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-3 shadow-lg"
          >
            <GroupSplitBreakdown breakdown={breakdown} members={members} />
          </div>
        )}
      </div>
    </Popover>
  );
}
