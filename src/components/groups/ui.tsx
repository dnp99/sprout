"use client";

import { useEffect, useRef, useState } from "react";
import { usePersonalShareToast } from "./usePersonalShareToast";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/overlays";
import { useStore } from "@/state/store";
import { GroupApiError, type GroupWriteTarget } from "@/state/groups";
import type { GroupOperation } from "@/lib/groups/validation";

export const inputClass =
  "min-h-11 w-full min-w-0 rounded-[10px] border border-edge bg-card px-3 py-2 text-[16px] text-ink focus:border-primary focus:outline-none";
export const buttonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-edge bg-card px-3 py-2 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:opacity-50";
export const primaryClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 py-2 text-[12.5px] font-semibold text-onprimary disabled:opacity-50";
/** Remove, leave and delete. Not `buttonClass` plus a red class: its own ink wins. */
export const dangerClass = `${buttonClass.replace("text-ink", "text-danger").replace("border-edge", "border-danger")}`;
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-[12px] font-semibold text-muted">
      {label}
      {children}
    </label>
  );
}
export function Panel({
  children,
  className = "",
  tone = "peach",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "peach" | "butter" | "mint" | "sky";
}) {
  return (
    <section
      data-group-surface={tone}
      className={`min-w-0 rounded-[14px] border border-edge bg-card p-4 sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}
/** Trap focus and restore it to the invoking control for keyboard/screen-reader users. */
export function GroupDialog({
  title,
  onClose,
  children,
  width = 400,
  mobileFullScreen = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
  mobileFullScreen?: boolean;
}) {
  return (
    <Modal fixed title={title} onClose={onClose} width={width} mobileFullScreen={mobileFullScreen}>
      {children}
    </Modal>
  );
}

/** Feedback is shared by every group form and only succeeds after the server commits. */
export function useGroupMutation(refresh: () => Promise<void>) {
  const save = useStore((s) => s.saveGroup),
    t = useTranslations("groups"),
    txns = useTranslations("txns"),
    { showToast } = useToast();
  const personalToast = usePersonalShareToast(refresh);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const lock = useRef(false),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const run = async (operation: GroupOperation, destination?: GroupWriteTarget) => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = destination ? await save(operation, destination) : await save(operation);
      if (active.current) {
        await refresh();
        if (result.personalShare) personalToast(result.personalShare);
        else if (operation.type === "void") showToast(txns("bulkDeleted", { count: 1 }));
        else showToast(t("saved"));
      }
      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : t("failed");
      if (active.current) {
        setError(message);
        showToast(message, "error");
      }
      if (active.current && e instanceof GroupApiError && e.status === 409) await refresh();
      throw e;
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  };
  return { run, busy, error, setError };
}
