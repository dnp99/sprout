"use client";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import type { GroupMember } from "@/lib/groups/dto";
import { useStore } from "@/state/store";
import { MemberInitial } from "./MemberInitial";

/** Who is in the group, for reading only: inviting and removing stay in Settings. */
export function GroupMembersDialog({
  members,
  onClose,
}: {
  members: GroupMember[];
  onClose: () => void;
}) {
  const t = useTranslations("groups");
  const settings = useTranslations("groupSettings");
  const userId = useStore((s) => s.user.id);
  // Outside the header, which would clip it and lend it its small type.
  return createPortal(
    <Modal title={t("members")} onClose={onClose} width={360}>
      <ul className="divide-y divide-edge">
        {members.map((member) => (
          <li key={member.id} className="flex min-h-11 items-center gap-3 py-2 text-body text-ink">
            <MemberInitial name={member.name} large />
            <span className="min-w-0 flex-1 break-words font-medium">{member.name}</span>
            {member.userId === userId && (
              <span className="rounded-full bg-track px-2 py-0.5 text-meta font-semibold">
                {settings("you")}
              </span>
            )}
            <span className="text-meta text-muted">
              {t(member.role === "owner" ? "owner" : "member")}
            </span>
          </li>
        ))}
      </ul>
    </Modal>,
    document.body,
  );
}
