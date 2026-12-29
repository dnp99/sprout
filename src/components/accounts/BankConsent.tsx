"use client";

import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";

const POINTS = [
  "password",
  "accounts",
  "balances",
  "ai",
  "logos",
  "personal",
  "leave",
  "beta",
] as const;

/** What people agree to before Plaid's window opens for a new bank. Keep it true:
 *  a change to what bank sync stores or shares belongs here too. */
export function BankConsent({
  onContinue,
  onCancel,
}: {
  onContinue: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("settingsPage.banks");
  return (
    <Modal title={t("consentTitle")} width={440} onClose={onCancel}>
      <ul className="list-disc space-y-2 pl-5 text-body text-ink">
        {POINTS.map((point) => (
          <li key={point}>{t(`consentPoints.${point}`)}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onContinue}
          className="action-button min-h-11 rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary"
        >
          {t("consentContinue")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="action-button min-h-11 rounded-[10px] border border-edge px-4 text-body font-semibold text-ink"
        >
          {t("cancel")}
        </button>
      </div>
    </Modal>
  );
}
