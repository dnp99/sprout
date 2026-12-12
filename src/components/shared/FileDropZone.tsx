"use client";

import { useState, type ReactNode } from "react";

/** Dashed drag-and-drop target shared by every import source (CSV, receipt
 * photo) so they look and behave the same. The zone owns only drag state; the
 * caller decides what a dropped file means. `actions` usually holds a <label
 * htmlFor={inputId}> styled as the primary button, which opens the hidden input. */
export function FileDropZone({
  inputId,
  accept,
  onFile,
  disabled = false,
  icon,
  title,
  activeTitle,
  body,
  actions,
  hint,
}: {
  inputId: string;
  accept: string;
  onFile: (file: File | undefined) => void;
  disabled?: boolean;
  icon: ReactNode;
  title: string;
  activeTitle: string;
  body?: string;
  actions: ReactNode;
  hint?: string;
}) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        // Ignore leave events fired when the pointer moves onto a child.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) onFile(event.dataTransfer.files?.[0]);
      }}
      className={`flex flex-col items-center rounded-[14px] border-2 border-dashed px-5 py-9 text-center transition-colors ${
        dragging ? "border-primary bg-primary-soft" : "border-edge bg-bg/40"
      }`}
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-[14px] ${
          dragging ? "bg-primary text-onprimary" : "bg-track text-primary"
        }`}
      >
        {icon}
      </span>
      <div className="mt-4 max-w-[30rem] text-[19px] font-bold tracking-[-.02em] text-ink">
        {dragging ? activeTitle : title}
      </div>
      {body && (
        <div className="mt-2 max-w-[32rem] text-[13px] font-medium leading-relaxed text-muted">
          {body}
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">{actions}</div>
      {hint && <div className="mt-3 text-[12px] font-medium text-subtle">{hint}</div>}
      <input
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        className="hidden"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          // Allow choosing the same file again after a failed attempt.
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** Shared button looks for drop-zone actions, so CSV and receipt stay identical. */
export const dropPrimaryClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13px] font-semibold text-onprimary";
export const dropSecondaryClass =
  "flex min-h-11 items-center gap-2 rounded-[12px] border border-edge bg-card px-4 text-[13px] font-semibold text-ink transition hover:border-soft-border";
