"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import type { SavedView, ViewFilters } from "@/lib/views/types";
import type { useSavedViews } from "./useSavedViews";

type Collection = ReturnType<typeof useSavedViews>;

/** Enter saves the named view without submitting its enclosing filter draft. */
export function SaveViewFields({
  collection,
  filters,
  mobile = false,
  valid = true,
}: {
  collection: Collection;
  filters: () => ViewFilters;
  mobile?: boolean;
  valid?: boolean;
}) {
  const t = useTranslations("txns");
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const disabled = !name.trim() || !valid || collection.busy || collection.loading;
  const save = () => {
    if (disabled) return;
    void collection.save(name.trim(), filters(), () => {
      setName("");
      setSaved(true);
    });
  };
  return (
    <div className={mobile ? "space-y-2 border-t border-edge pt-4" : undefined}>
      {mobile && <h3 className="text-label font-semibold text-ink">{t("saveCurrentView")}</h3>}
      <div className={mobile ? "flex flex-wrap items-center gap-2" : "flex items-center gap-2"}>
        <input
          aria-label={t("saveViewPlaceholder")}
          value={name}
          disabled={collection.busy}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              save();
            }
          }}
          placeholder={t("saveViewPlaceholder")}
          maxLength={60}
          className={`${mobile ? "min-h-11 min-w-32 text-control" : "h-9 min-w-0 text-[12.5px] font-medium"} flex-1 rounded-[8px] border border-edge bg-track px-2.5 text-ink outline-none focus:border-primary`}
        />
        <button
          type="button"
          onClick={save}
          disabled={disabled}
          className={`${mobile ? "min-h-11 text-control" : "h-9 text-[12px]"} flex flex-none items-center gap-1 rounded-[8px] bg-primary px-3 font-semibold text-onprimary hover:brightness-95 disabled:opacity-50`}
        >
          {!mobile && <Plus size={13} strokeWidth={2.6} />}
          {t("saveView")}
        </button>
      </div>
      {mobile && saved && (
        <p role="status" className="text-meta text-muted">
          {t("savedViewSuccess")}
        </p>
      )}
      {collection.error === "save" && (
        <p role="alert" className="text-meta text-danger">
          {t("savedViewsWriteFailed")}
        </p>
      )}
    </div>
  );
}

/** Keep recall and management in one list so both layouts expose the same views. */
export function SavedViewList({
  collection,
  onRecall,
  mobile = false,
}: {
  collection: Collection;
  onRecall: (view: SavedView) => void;
  mobile?: boolean;
}) {
  const t = useTranslations("txns");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const actionSize = mobile ? "h-11 w-11" : "h-7 w-7";
  const actionClass = `flex ${actionSize} items-center justify-center rounded-[6px] hover:bg-track`;
  function rename(view: SavedView) {
    const name = editing?.name.trim();
    if (!name || name === view.name) setEditing(null);
    else void collection.rename(view.id, name, () => setEditing(null));
  }

  return (
    <div className={mobile ? "min-w-0" : "mt-3 flex flex-col"}>
      {mobile && <h3 className="mb-1 text-label font-semibold text-ink">{t("savedViews")}</h3>}
      {collection.loading && (
        <p role="status" className="py-2 text-meta text-muted">
          {t("loadingSavedViews")}
        </p>
      )}
      {collection.error === "load" && (
        <div>
          <p role="alert" className="py-2 text-meta text-danger">
            {t("savedViewsLoadFailed")}
          </p>
          <button
            type="button"
            onClick={() => void collection.load()}
            className="min-h-11 text-label text-ink underline"
          >
            {t("retrySavedViews")}
          </button>
        </div>
      )}
      {!collection.loading && collection.error !== "load" && collection.views.length === 0 && (
        <p className={mobile ? "py-1 text-meta text-muted" : "py-2 text-[12px] text-muted"}>
          {t("noViews")}
        </p>
      )}
      {collection.error === "manage" && (
        <p role="alert" className="text-meta text-danger">
          {t("savedViewsWriteFailed")}
        </p>
      )}
      <div className={mobile ? "max-h-48 overflow-y-auto overscroll-y-contain" : undefined}>
        {collection.views.map((view) => (
          <div
            key={view.id}
            className={`flex items-center justify-between gap-2 border-t border-edge first:border-t-0 ${mobile ? "" : "py-2"}`}
          >
            {editing?.id === view.id ? (
              <input
                aria-label={t("rename")}
                value={editing.name}
                onChange={(e) => setEditing({ id: view.id, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    rename(view);
                  }
                }}
                onBlur={mobile ? undefined : () => rename(view)}
                maxLength={60}
                autoFocus
                className={`${mobile ? "min-h-11 text-control" : "h-7 text-[12.5px]"} min-w-0 flex-1 rounded-[6px] border border-primary bg-track px-2 text-ink outline-none`}
              />
            ) : (
              <button
                type="button"
                onClick={() => onRecall(view)}
                className={`${mobile ? "min-h-11 break-words text-body" : "truncate text-[12.5px]"} min-w-0 flex-1 text-left font-semibold text-ink hover:text-primary`}
              >
                {view.name}
              </button>
            )}
            <div className="flex flex-none items-center gap-0.5">
              {editing?.id === view.id ? (
                <button
                  type="button"
                  disabled={collection.busy}
                  onClick={() => rename(view)}
                  className={`${actionClass} text-primary`}
                  aria-label={t("save")}
                >
                  <Check size={mobile ? 16 : 13} strokeWidth={2} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={collection.busy}
                  onClick={() => setEditing({ id: view.id, name: view.name })}
                  className={`${actionClass} text-muted hover:text-ink`}
                  aria-label={t("rename")}
                >
                  <Pencil size={mobile ? 16 : 12} strokeWidth={2} />
                </button>
              )}
              <ConfirmAction
                type="button"
                disabled={collection.busy}
                onClick={() => void collection.remove(view.id)}
                portalContainer={
                  mobile
                    ? (trigger) => trigger.closest<HTMLElement>(".transaction-filter-overlay")
                    : undefined
                }
                className={`${actionClass} text-danger`}
                aria-label={t("delete")}
              >
                <Trash2 size={mobile ? 16 : 12} strokeWidth={2} />
              </ConfirmAction>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
