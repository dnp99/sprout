"use client";

import { useEffect, useRef, useState } from "react";
import { usePersonalShareToast } from "./usePersonalShareToast";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { useTransactionToast } from "@/components/shared/useTransactionToast";
import { Modal } from "@/components/ui/overlays";
import { useStore } from "@/state/store";
import { GroupApiError, type GroupWriteTarget } from "@/state/groups";
import type { GroupOperation } from "@/lib/groups/validation";
import { recordName } from "@/lib/record-name";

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
export function useGroupMutation(refresh: (background?: boolean) => Promise<void>) {
  const save = useStore((s) => s.saveGroup),
    data = useStore((s) => s.groupData),
    hide = useStore((s) => s.hideGroupEntries),
    show = useStore((s) => s.showGroupEntries),
    t = useTranslations("groups"),
    txns = useTranslations("txns"),
    { showToast } = useToast(),
    transactionToast = useTransactionToast();
  const personalToast = usePersonalShareToast(refresh);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [deletes, setDeletes] = useState(0);
  const lock = useRef(false),
    active = useRef(true);
  // Each write needs the revision the previous one left behind, so they take turns.
  const queue = useRef<Promise<void>>(Promise.resolve());
  // A delete can outlive the view it started in; refresh whatever is open by then.
  const latestRefresh = useRef(refresh);
  useEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);
  const takeTurn = async () => {
    const previous = queue.current;
    let release = () => {};
    queue.current = new Promise((resolve) => (release = resolve));
    await previous;
    return release;
  };
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  /** The record leaves the screen first, the toast follows the server's answer,
   * and totals catch up quietly. Browsing and further deletes stay available; `deleting`
   * pauses writes that would send the revision this one is about to replace. */
  const remove = async (operation: Extract<GroupOperation, { type: "void" }>) => {
    // Read before the refresh drops the record, so the toast can still name it.
    const entry = (data?.reportEntries ?? data?.entries)?.find((row) => row.id === operation.id);
    hide([operation.id]);
    setDeletes((count) => count + 1);
    const refreshQuietly = async () => {
      if (active.current) await latestRefresh.current(true).catch(() => {});
    };
    const release = await takeTurn();
    try {
      const result = await save(operation, data?.group.id);
      if (result.personalShare) personalToast(result.personalShare);
      else if (entry)
        transactionToast.deleted({
          merchant: recordName(entry.merchant || t(entry.kind)),
          amountCents: entry.amountCents,
        });
      else showToast(txns("bulkDeleted", { count: 1 }));
      await refreshQuietly();
      return result;
    } catch (e) {
      show([operation.id]);
      showToast(e instanceof Error ? e.message : t("failed"), "error");
      if (e instanceof GroupApiError && e.status === 409) await refreshQuietly();
      throw e;
    } finally {
      release();
      setDeletes((count) => count - 1);
    }
  };
  const run = async (operation: GroupOperation, destination?: GroupWriteTarget) => {
    if (operation.type === "void") return remove(operation);
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError(null);
    const release = await takeTurn();
    try {
      const result = destination ? await save(operation, destination) : await save(operation);
      if (active.current) {
        await refresh();
        if (result.personalShare) personalToast(result.personalShare);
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
      release();
      lock.current = false;
      if (active.current) setBusy(false);
    }
  };
  return { run, busy, deleting: deletes > 0, error, setError };
}
