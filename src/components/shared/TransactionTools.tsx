"use client";

import { ArrowLeftRight, Ellipsis, FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { HeaderMenu, HeaderMenuItem } from "@/components/ui/HeaderMenu";
import { ToolLabel } from "./ToolLabel";
import { useStore } from "@/state/store";

/** Both ledgers keep related workspaces beside transaction browsing. Group
 * navigation uses explicit routes so these actions never touch Personal data.
 * Phones keep them in one labelled menu, even when there is a single action, so
 * the month row holds the same four buttons in both ledgers. */
export function TransactionTools({
  mobile = false,
  groupId,
  disabled = false,
}: {
  mobile?: boolean;
  groupId?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("txns");
  const nav = useTranslations("nav");
  const groups = useTranslations("groups");
  const router = useRouter();
  const goMobile = useStore((s) => s.goMobile);
  const open = (section: "import" | "settlements") => {
    if (groupId) router.push(`/groups/${groupId}/${section}`);
    else if (section === "import") goMobile(section);
  };
  const settle = groups("settlements");
  if (mobile)
    return (
      <HeaderMenu
        label={t("more")}
        disabled={disabled}
        context={groupId ? "group" : "personal"}
        triggerClassName="ledger-tool-button flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-edge bg-card text-muted transition-colors hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 motion-reduce:transition-none"
        trigger={<Ellipsis size={17} strokeWidth={2} aria-hidden="true" />}
      >
        <HeaderMenuItem icon={FileUp} onSelect={() => open("import")}>
          {nav("import")}
        </HeaderMenuItem>
        {groupId && (
          <HeaderMenuItem icon={ArrowLeftRight} onSelect={() => open("settlements")}>
            {settle}
          </HeaderMenuItem>
        )}
      </HeaderMenu>
    );
  if (!groupId) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={nav("transactions")}>
      <button
        type="button"
        disabled={disabled}
        aria-label={settle}
        onClick={() => open("settlements")}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:opacity-50"
      >
        <ArrowLeftRight size={16} strokeWidth={2} aria-hidden="true" />
        <ToolLabel collapse="wide">{settle}</ToolLabel>
      </button>
    </div>
  );
}
