"use client";
import { useTranslations } from "next-intl";

/** For banks connected before Sprout saved balances: the consent note's own wording,
 *  so nothing is saved until they agree to the same thing as everyone else. */
export function ShowBalances({ busy, onAccept }: { busy: boolean; onAccept: () => void }) {
  const t = useTranslations("settingsPage.banks");
  const a = useTranslations("accounts");
  return (
    <section
      aria-label={a("showBalances")}
      className="rounded-[14px] border border-edge bg-card px-4 py-3.5"
    >
      <p className="text-body text-ink">{t("consentPoints.balances")}</p>
      <button
        type="button"
        disabled={busy}
        onClick={onAccept}
        className="action-button mt-3 min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50"
      >
        {a("showBalances")}
      </button>
    </section>
  );
}
