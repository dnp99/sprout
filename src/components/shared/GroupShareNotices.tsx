"use client";

import { Tag, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PageAlert } from "@/components/ui/PageAlert";
import type { GroupPersonalNotice } from "@/lib/group-personal/dto";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";

/** Plan 036 notices in Personal: one-time messages about group shares (added
 * from someone else's record, removed because the group record was voided) and
 * a reminder when auto-added shares landed in Uncategorized. The reminder is
 * actionable: one share opens its editor, several apply the uncategorized
 * filter (the same one Overview's review link uses). */
export function GroupShareNotices({
  className = "",
  mobile = false,
}: {
  className?: string;
  mobile?: boolean;
}) {
  const t = useTranslations("groupPersonal");
  const o = useTranslations("overview");
  const transactions = useStore((s) => s.transactions);
  const userId = useStore((s) => s.user.id);
  const set = useStore((s) => s.set);
  const openTransaction = useStore((s) => s.openTransaction);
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

  const needing = transactions.filter((t) => t.groupLink && !t.categoryId);
  const uncategorized = needing.length;
  const review = () => {
    if (uncategorized === 1) {
      if (mobile) openTransaction(needing[0].id);
      else set({ webEditTxnId: needing[0].id });
      return;
    }
    set(
      mobile
        ? { txnQuickType: "uncategorized", txnCategory: "all" }
        : { webView: "transactions", webTxnType: "all", txnQuickType: "uncategorized" },
    );
  };
  const dismiss = (id: string) => {
    setNotices((all) => all.filter((n) => n.id !== id));
    // Seen state is best-effort; a failed write only means it shows once more.
    void groupFetch("/api/group-personal/notices", { ids: [id] }).catch(() => undefined);
  };
  const message = (n: GroupPersonalNotice) => {
    // "Others added" is shown once per group, so it names the group rather than
    // the first record (whose name can change later).
    if (n.kind !== "voided")
      return {
        title: t("noticeOthersAddedTitle"),
        detail: t("noticeOthersAdded", { group: n.groupName }),
      };
    // A nameless record's copy borrows the group's name; don't print it twice.
    const named = n.merchant && n.merchant !== n.groupName;
    return {
      title: t("noticeVoidedTitle"),
      detail: named
        ? t("noticeVoided", { merchant: n.merchant, group: n.groupName })
        : t("noticeVoidedUnnamed", { group: n.groupName }),
    };
  };
  if (!notices.length && !uncategorized) return null;
  return (
    <div className={`grid gap-2 ${className}`}>
      {notices.map((n) => {
        const { title, detail } = message(n);
        return (
          <PageAlert
            key={n.id}
            role="status"
            icon={Users}
            title={title}
            detail={detail}
            onDismiss={() => dismiss(n.id)}
            dismissLabel={t("dismiss")}
          />
        );
      })}
      {uncategorized > 0 && (
        <PageAlert
          icon={Tag}
          title={t("needsCategory", { count: uncategorized })}
          onClick={review}
          action={o("review")}
        />
      )}
    </div>
  );
}
