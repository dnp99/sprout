"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useDesktop } from "@/hooks/useDesktop";
import { categoryLabel } from "@/lib/categories/labels";
import { pickerPosition, type PickerPosition } from "@/lib/picker-position";
import { CategoryMenu, type CategoryMenuChoices } from "./CategoryMenu";
import { CategoryPath } from "./CategoryPath";

export type CategoryMenuButtonProps = CategoryMenuChoices & {
  disabled: boolean;
  invalid?: boolean;
  describedBy?: string;
  className: string;
  /** Shown before the name, e.g. the category's icon in a transaction row. */
  leading?: ReactNode;
};

/** Shows the chosen category and opens the category menu. Every place that sets
 *  one transaction's category uses this, so the menu is the same everywhere. */
export function CategoryMenuButton({
  disabled,
  invalid = false,
  describedBy,
  className,
  leading,
  ...choices
}: CategoryMenuButtonProps) {
  const { categories, value, label, placeholder, required } = choices;
  const [open, setOpen] = useState(false);
  const desktop = useDesktop();
  const [position, setPosition] = useState<PickerPosition>();
  const [context, setContext] = useState<string | undefined>();
  const dialogId = useId();
  const close = useCallback(() => setOpen(false), []);
  const selected = categories.find((category) => category.id === value);
  const text = selected ? categoryLabel(categories, selected) : placeholder;
  return (
    <>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-controls={open ? dialogId : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-required={required}
        disabled={disabled}
        title={text}
        onClick={(event) => {
          setContext(
            event.currentTarget.closest<HTMLElement>("[data-ledger-context]")?.dataset
              .ledgerContext,
          );
          setPosition(
            pickerPosition(event.currentTarget.getBoundingClientRect(), {
              width: window.innerWidth,
              height: window.innerHeight,
            }),
          );
          setOpen(true);
        }}
        className={`${className} transaction-category-trigger flex items-center justify-between gap-2 text-left`}
      >
        {leading}
        <CategoryPath label={text} />
        <ChevronDown
          size={16}
          className={`shrink-0 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open &&
        createPortal(
          <CategoryMenu
            {...choices}
            onClose={close}
            context={context}
            dialogId={dialogId}
            desktop={desktop}
            position={position}
          />,
          document.body,
        )}
    </>
  );
}
