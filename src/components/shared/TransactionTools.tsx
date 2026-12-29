"use client";

import { ArrowLeftRight, Ellipsis, FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { HeaderMenu, HeaderMenuItem } from "@/components/ui/HeaderMenu";
import { ToolLabel } from "./ToolLabel";
import { useStore } from "@/state/store";

const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-edge bg-card text-muted transition-colors hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 motion-reduce:transition-none";

/** Both ledgers keep related workspaces beside transaction browsing. Group
 * navigation uses explicit routes so these actions never touch Personal data.
 * On phones a lone action stays a direct button; several share a labelled menu,
 * so the month row holds the same three buttons in both ledgers. */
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
  const set = useStore((s) => s.set);
  const goMobile = useStore((s) => s.goMobile);
  const open = (section: "import" | "settlements") => {
    if (groupId) router.push(`/groups/${groupId}/${section}`);
    else if (section !== "settlements") {
      if (mobile) goMobile(section);
      else set({ webView: section });
    }
  };
  const actions = [
    ...(mobile ? [{ section: "import" as const, label: nav("import"), icon: FileUp }] : []),
    ...(groupId
      ? [{ section: "settlements" as const, label: groups("settlements"), icon: ArrowLeftRight }]
      : []),
  ];
  if (!actions.length) return null;
  if (mobile && actions.length > 1)
    return (
      <HeaderMenu
        label={t("more")}
        disabled={disabled}
        context={groupId ? "group" : "personal"}
        triggerClassName={`ledger-tool-button ${iconButton}`}
        trigger={<Ellipsis size={17} strokeWidth={2} aria-hidden="true" />}
      >
        {actions.map(({ section, label, icon }) => (
          <HeaderMenuItem key={section} icon={icon} onSelect={() => open(section)}>
            {label}
          </HeaderMenuItem>
        ))}
      </HeaderMenu>
    );
  return (
    <div
      className={
        mobile
          ? "mobile-ledger-tools flex shrink-0 items-center gap-1"
          : "mb-3 flex flex-wrap gap-2"
      }
      role="group"
      aria-label={nav("transactions")}
    >
      {actions.map(({ section, label, icon: Icon }) => (
        <button
          key={section}
          type="button"
          disabled={disabled}
          aria-label={label}
          title={mobile ? label : undefined}
          onClick={() => open(section)}
          className={
            mobile
              ? iconButton
              : "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:opacity-50"
          }
        >
          <Icon size={mobile ? 17 : 16} strokeWidth={2} aria-hidden="true" />
          {!mobile && <ToolLabel collapse="wide">{label}</ToolLabel>}
        </button>
      ))}
    </div>
  );
}
