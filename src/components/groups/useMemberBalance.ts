import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { GroupSnapshot } from "@/lib/groups/dto";

/** A member's overall balance in words, as Split & settle shows it. */
export function useMemberBalance(data: GroupSnapshot) {
  const t = useTranslations("groups");
  const settings = useTranslations("groupSettings");
  const fmt = useFormatters();
  return (member: { id: string }) => {
    const cents = data.balances[member.id] ?? 0;
    if (!cents) return settings("settled");
    const amount = fmt.money(Math.abs(cents));
    if (member.id === data.group.memberId)
      return t(cents > 0 ? "youAreOwed" : "youOwe", { amount });
    return t(cents > 0 ? "memberIsOwed" : "memberOwes", { amount });
  };
}
