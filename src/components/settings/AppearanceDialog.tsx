"use client";

import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { AppearanceSettings } from "./AppearanceSettings";

/** Settings → Appearance over the page a person is on, for the account menus: they see the
 *  change behind it and keep their place. Portaled out of the rail and header, so it carries
 *  the ledger's colours itself. */
export function AppearanceDialog({
  context,
  onClose,
}: {
  context: "personal" | "group";
  onClose: () => void;
}) {
  const t = useTranslations("settingsPage");
  return createPortal(
    <div data-ledger-context={context}>
      <Modal title={t("appearance")} onClose={onClose} width={560}>
        <AppearanceSettings framed={false} />
      </Modal>
    </div>,
    document.body,
  );
}
