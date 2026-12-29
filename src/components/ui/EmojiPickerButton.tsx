"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDesktop } from "@/hooks/useDesktop";
import { useModalFocus } from "@/hooks/useModalFocus";
import { pickerPosition, type PickerPosition } from "@/lib/picker-position";
import { EmojiPicker } from "./EmojiPicker";
import { EntitySymbol } from "./EntitySymbol";
import { Modal } from "./overlays";

type Choices = {
  value: string;
  onChange: (emoji: string) => void;
  /** Names both the button and the picker it opens. */
  label: string;
  suggested?: readonly string[];
};

/** Shows the chosen emoji and opens the picker: a popover beside the button on
 *  desktop, a dialog on phones. */
export function EmojiPickerButton({
  joined = false,
  ...choices
}: Choices & {
  /** Sits inside a field that already draws the border. */
  joined?: boolean;
}) {
  const { value, label } = choices;
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PickerPosition>();
  const [context, setContext] = useState<string | undefined>();
  const desktop = useDesktop();
  const close = useCallback(() => setOpen(false), []);
  const choose = (emoji: string) => {
    choices.onChange(emoji);
    close();
  };
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          const trigger = event.currentTarget;
          setContext(trigger.closest<HTMLElement>("[data-ledger-context]")?.dataset.ledgerContext);
          setPosition(
            pickerPosition(trigger.getBoundingClientRect(), {
              width: window.innerWidth,
              height: window.innerHeight,
            }),
          );
          setOpen(true);
        }}
        className={`flex flex-none items-center justify-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${joined ? "min-h-11 w-12 rounded-l-[9px] border-r border-edge hover:bg-track focus-visible:-outline-offset-2" : "h-11 w-11 rounded-[10px] border border-edge bg-track hover:border-primary"}`}
      >
        <EntitySymbol emoji={value} size={20} />
      </button>
      {open &&
        (desktop ? (
          createPortal(
            <EmojiPopover
              {...choices}
              onChange={choose}
              onClose={close}
              context={context}
              position={position}
            />,
            document.body,
          )
        ) : (
          <Modal title={label} onClose={close} width={420}>
            <EmojiPicker {...choices} onChange={choose} className="emoji-picker-dialog" />
          </Modal>
        ))}
    </>
  );
}

function EmojiPopover({
  label,
  onClose,
  context,
  position,
  ...choices
}: Choices & { onClose: () => void; context?: string; position?: PickerPosition }) {
  const ref = useRef<HTMLDivElement>(null);
  // The form around it owns browser Back, as with the category menu.
  useModalFocus(ref, onClose, false);
  useEffect(() => {
    window.addEventListener("resize", onClose);
    return () => window.removeEventListener("resize", onClose);
  }, [onClose]);
  return (
    <div
      data-ledger-context={context}
      className="fixed inset-0 z-[120]"
      onClick={(event) => {
        // React passes a portal's clicks on to the form the button sits in.
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="fixed flex flex-col overflow-hidden rounded-[14px] border border-edge bg-card px-3 pb-2 text-ink shadow-2xl"
        style={position}
      >
        <EmojiPicker {...choices} className="flex-1" />
      </div>
    </div>
  );
}
