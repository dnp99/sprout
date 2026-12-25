"use client";

import { useState } from "react";
import { Modal } from "./overlays";

/** Icon button that opens a grid of real emojis. For ledger icons only: category
 * icons use `EmojiIconPicker`, where an emoji is just the key of a drawn symbol. */
export function EmojiChoice({
  value,
  options,
  label,
  onChange,
}: {
  value: string;
  options: string[];
  label: string;
  onChange: (emoji: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-edge bg-track text-[20px] leading-none transition hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {value}
      </button>
      {open && (
        <Modal title={label} onClose={() => setOpen(false)} width={420}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
            {/* Screen readers announce each emoji's own name in the reader's language. */}
            {options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === value}
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={`flex min-h-11 items-center justify-center rounded-[10px] text-[22px] transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${option === value ? "bg-primary-soft" : "hover:bg-track"}`}
              >
                {option}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
