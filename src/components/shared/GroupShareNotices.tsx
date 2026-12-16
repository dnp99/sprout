"use client";

import { Info, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { GroupPersonalNotice } from "@/lib/group-personal/dto";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";

/** Plan 036 notices in Personal: one-time messages about group shares (added
 * from someone else's record, removed because the group record was voided) and
 * a reminder when auto-added shares landed in Uncategorized. */
export function GroupShareNotices({ className = "" }: { className?: string }) {
  const t = useTranslations("groupPersonal");
  const transactions = useStore((s) => s.transactions);
  const userId = useStore((s) => s.user.id);
  const [notices, setNotices] = useState<GroupPersonalNotice[]>([]);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    groupFetch<{ notices: GroupPersonalNotice[] }>("/api/group-personal/notices")
      .then((r) => live && setNotices(r.notices))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [userId]);

  const uncategorized = transactions.filter((t) => t.groupLink && !t.categoryId).length;
  const dismiss = (id: string) => {
    setNotices((all) => all.filter((n) => n.id !== id));
    // Seen state is best-effort; a failed write only means it shows once more.
    void groupFetch("/api/group-personal/notices", { ids: [id] }).catch(() => undefined);
  };
  if (!notices.length && !uncategorized) return null;
  return (
    <div className={`grid gap-2 ${className}`}>
      {notices.map((n) => (
        <p
          key={n.id}
          role="status"
          className="flex items-start gap-2 rounded-[14px] border border-edge bg-card py-1 pl-3 pr-1 text-sm text-ink"
        >
          <Info size={15} strokeWidth={2} aria-hidden className="mt-3 flex-none text-primary" />
          <span className="min-w-0 flex-1 py-2.5">
            {t(n.kind === "voided" ? "noticeVoided" : "noticeOthersAdded", {
              merchant: n.merchant,
              group: n.groupName,
            })}
          </span>
          <button
            type="button"
            onClick={() => dismiss(n.id)}
            aria-label={t("dismiss")}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-muted hover:bg-track hover:text-ink"
          >
            <X size={15} strokeWidth={2} />
          </button>
        </p>
      ))}
      {uncategorized > 0 && (
        <p
          role="status"
          className="flex min-h-11 items-center gap-2 rounded-[14px] border border-primary bg-primary-soft px-3 text-sm text-ink"
        >
          <Info size={15} strokeWidth={2} aria-hidden className="flex-none text-primary" />
          {t("needsCategory", { count: uncategorized })}
        </p>
      )}
    </div>
  );
}
