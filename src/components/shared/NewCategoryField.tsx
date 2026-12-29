"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CATEGORY_NAME_MAX_LENGTH } from "@/lib/categories/validation";

/** Names a category without leaving the menu. It asks only for the name; the
 *  icon, colour and budget keep their defaults until edited in Settings. */
export function NewCategoryField({
  initialName,
  onCreate,
  onCancel,
}: {
  initialName: string;
  onCreate: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations("categoryPicker");
  const common = useTranslations("txns");
  const [name, setName] = useState(initialName.slice(0, CATEGORY_NAME_MAX_LENGTH));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    input.current?.focus();
    return () => {
      active.current = false;
    };
  }, []);
  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onCreate(name.trim());
    } catch (cause) {
      if (active.current) setError(cause instanceof Error ? cause.message : t("createFailed"));
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="space-y-2 p-2">
      <input
        ref={input}
        aria-label={t("newName")}
        placeholder={t("newName")}
        value={name}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void save();
          } else if (event.key === "Escape") {
            // Back to the list, not out of the menu.
            event.preventDefault();
            onCancel();
          }
        }}
        className="min-h-11 w-full min-w-0 rounded-[10px] border border-edge bg-bg px-3 text-control text-ink outline-none placeholder:text-muted focus:border-primary"
      />
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={() => void save()}
          className="action-button min-h-11 rounded-[8px] bg-primary px-3 text-control font-semibold text-onprimary disabled:opacity-50"
        >
          {t("add")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="action-button min-h-11 rounded-[8px] border border-edge px-3 text-control"
        >
          {common("cancel")}
        </button>
      </div>
    </div>
  );
}
