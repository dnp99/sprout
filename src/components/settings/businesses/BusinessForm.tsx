"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CategoryIdentityFields } from "@/components/shared/CategoryIdentityFields";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import type { Business } from "@/lib/types";
import { useStore } from "@/state/store";

/** Add a business, or change an existing one's name, icon and color together. */
export function BusinessForm({ business, onDone }: { business?: Business; onDone: () => void }) {
  const saveBusiness = useStore((s) => s.saveBusiness);
  const t = useTranslations("settingsPage.businesses");
  const [name, setName] = useState(business?.name ?? "");
  const [emoji, setEmoji] = useState(business?.emoji ?? "💼");
  const [color, setColor] = useState(business?.color ?? "#c98a5a");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await saveBusiness({ name: name.trim(), emoji, color }, business?.id);
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
      setBusy(false);
    }
  }

  return (
    <form
      aria-label={business ? t("edit", { name: business.name }) : t("add")}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      onKeyDown={(event) => {
        // The icon picker is a dialog with its own Escape.
        const inDialog = (event.target as HTMLElement).closest('[role="dialog"]');
        if (event.key === "Escape" && !busy && !inDialog) onDone();
      }}
      className="space-y-4"
    >
      <CategoryIdentityFields
        autoFocus
        placeholder={t("placeholder")}
        name={name}
        emoji={emoji}
        color={color}
        onName={setName}
        onEmoji={setEmoji}
        onColor={setColor}
        disabled={busy}
      />
      {error && (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="action-button inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-[12.5px] font-semibold text-onprimary disabled:opacity-50"
        >
          {busy && <LoadingIndicator size={14} />}
          {business ? t("save") : t("add")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDone}
          className="action-button inline-flex min-h-11 items-center justify-center rounded-[10px] border border-edge bg-card px-4 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:opacity-50"
        >
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
