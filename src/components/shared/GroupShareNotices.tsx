"use client";

import { Tag, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PageAlert } from "@/components/ui/PageAlert";
import { PageAlertSummary } from "@/components/ui/PageAlertSummary";
import type { GroupPersonalNotice } from "@/lib/group-personal/dto";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";

/** One card per kind, however many notices there are. */
const KINDS: GroupPersonalNotice["kind"][] = ["voided", "othersAdded"];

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
        : {
            webView: "transactions",
            webTxnType: "all",
            txnQuickType: "uncategorized",
            // The shares counted here can be from any month.
            webTxnSelectedMonth: false,
          },
    );
  };
  const dismiss = (ids: string[]) => {
    setNotices((all) => all.filter((n) => !ids.includes(n.id)));
    // Seen state is best-effort; a failed write only means it shows once more.
    void groupFetch("/api/group-personal/notices", { ids }).catch(() => undefined);
  };
  // A nameless record's copy borrows the group's name; don't print it twice.
  const isNamed = (n: GroupPersonalNotice) => !!n.merchant && n.merchant !== n.groupName;
  const message = (n: GroupPersonalNotice) => {
    // "Others added" is shown once per group, so it names the group rather than
    // the first record (whose name can change later).
    if (n.kind !== "voided")
      return {
        title: t("noticeOthersAddedTitle"),
        detail: t("noticeOthersAdded", { group: n.groupName }),
      };
    return {
      title: t("noticeVoidedTitle"),
      detail: isNamed(n)
        ? t("noticeVoided", { merchant: n.merchant, group: n.groupName })
        : t("noticeVoidedUnnamed", { group: n.groupName }),
    };
  };
  const summary = (kind: GroupPersonalNotice["kind"], rows: GroupPersonalNotice[]) => {
    const groups = new Set(rows.map((n) => n.groupName));
    if (kind !== "voided")
      return {
        title: t("noticeOthersAddedTitle"),
        detail: t("noticeOthersAddedMany", { count: rows.length }),
        items: rows.map((n) => ({ id: n.id, label: n.groupName })),
      };
    return {
      title: t("noticeVoidedMany", { count: rows.length }),
      detail:
        groups.size === 1
          ? t("noticeVoidedInGroup", { group: rows[0].groupName })
          : t("noticeVoidedInGroups", { count: groups.size }),
      items: rows.map((n) => ({
        id: n.id,
        label: isNamed(n) ? n.merchant : t("noticeUnnamed"),
        note: groups.size > 1 ? n.groupName : undefined,
      })),
    };
  };
  if (!notices.length && !uncategorized) return null;
  return (
    <div className={`grid gap-2 ${className}`}>
      {KINDS.map((kind) => {
        const rows = notices.filter((n) => n.kind === kind);
        if (!rows.length) return null;
        const shared = {
          icon: Users,
          onDismiss: () => dismiss(rows.map((n) => n.id)),
          dismissLabel: t("dismiss"),
        };
        return rows.length === 1 ? (
          <PageAlert key={kind} role="status" {...message(rows[0])} {...shared} />
        ) : (
          <PageAlertSummary
            key={kind}
            {...summary(kind, rows)}
            {...shared}
            viewLabel={t("noticeView")}
            hideLabel={t("noticeHide")}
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
