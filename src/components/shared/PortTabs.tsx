"use client";

import { Download, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { TabList } from "@/components/ui/Tabs";

export type PortTab = "export" | "import";

/** Import/export owners supply Tabs so the control and its panel share IDs and
 *  scroll policy. Uses the quiet segment style so it never outweighs the
 *  page's primary action. `fullWidth` stretches the track to fill its
 *  container (mobile); on desktop the owner portals it into the page header. */
export function PortTabs({
  fullWidth = false,
  disabled = false,
}: {
  fullWidth?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("importer");
  return (
    <TabList
      label={`${t("export")} / ${t("import")}`}
      disabled={disabled}
      className={fullWidth ? "choice-track--block" : ""}
      options={[
        {
          value: "export",
          icon: <Download size={14} strokeWidth={2} />,
          label: t("export"),
        },
        {
          value: "import",
          icon: <Upload size={14} strokeWidth={2} />,
          label: t("import"),
        },
      ]}
      shape="rounded"
      size="compact"
      appearance="quiet"
    />
  );
}
