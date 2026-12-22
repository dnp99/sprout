import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";

/** Members see why a control is missing and whom to ask, instead of a gap. */
export function OwnerOnlyNote({
  data,
  action,
}: {
  data: GroupSnapshot;
  action: "rename" | "members" | "archive";
}) {
  const t = useTranslations("groupSettings");
  if (data.group.role === "owner") return null;
  const owner = data.members.find((m) => m.role === "owner" && m.status === "active");
  return (
    <p className="mt-4 flex items-start gap-2 rounded-[10px] bg-track p-3 text-body text-ink">
      <Lock size={15} strokeWidth={2} aria-hidden="true" className="mt-0.5 flex-none text-muted" />
      <span className="min-w-0 break-words">
        {/* The owner of an archived group can have deleted their account. */}
        {owner ? t(`ownerOnly.${action}`, { name: owner.name }) : t("noOwner")}
      </span>
    </p>
  );
}
