"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { localCalendarDate } from "@/lib/calendar";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { InviteDelivery } from "./InviteDelivery";
import { OwnerOnlyNote } from "./OwnerOnlyNote";
import type { GroupConfirm } from "./useGroupConfirmation";
import { useMemberBalance } from "./useMemberBalance";
import { Panel, buttonClass, dangerClass, primaryClass } from "./ui";

type Member = GroupSnapshot["members"][number];
/** Shown once by the server; `member` is set when it only readmits that person. */
type ShownInvite = { id: string; token: string; member?: Member };

/** Who is in the group and what they owe. Only the owner can change it, and
 * every change to someone's access is confirmed first. */
export function GroupMembersPanel({
  data,
  act,
  busy,
  confirm,
}: {
  data: GroupSnapshot;
  act: (op: GroupOperation) => Promise<{ id?: string; token?: string } | null>;
  busy: boolean;
  confirm: GroupConfirm;
}) {
  const t = useTranslations("groups");
  const settings = useTranslations("groupSettings");
  const fmt = useFormatters();
  const balanceText = useMemberBalance(data);
  const [shown, setShown] = useState<ShownInvite | null>(null);
  const isOwner = data.group.role === "owner";
  const archived = !!data.group.archivedAt;
  const active = data.members.filter((m) => m.status === "active");
  const former = data.members.filter((m) => m.status !== "active");
  const open = data.invites.filter(
    (i) => !i.used && !i.revoked && new Date(i.expiresAt) > new Date(),
  );
  // A revoked or used link must not stay on screen, ready to be sent.
  const delivery = shown && open.some((i) => i.id === shown.id) ? shown : null;

  const invite = async (member?: Member) => {
    const result = await act({ type: "invite", reactivateMemberId: member?.id ?? null });
    if (result?.id && result.token) setShown({ id: result.id, token: result.token, member });
  };
  const remove = async (member: Member) => {
    const ok = await confirm(settings("removeMessage", { balance: balanceText(member) }), {
      title: settings("removeTitle", { name: member.name }),
      confirmLabel: t("remove"),
    });
    if (ok) void act({ type: "remove", id: member.id });
  };
  const transfer = async (member: Member) => {
    const ok = await confirm(settings("transferMessage", { name: member.name }), {
      title: settings("transferTitle", { name: member.name }),
      confirmLabel: t("transfer"),
    });
    if (ok) void act({ type: "transfer", id: member.id });
  };
  const row = (m: Member, actions: React.ReactNode) => (
    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="min-w-0 text-body">
        <p className="flex flex-wrap items-center gap-2">
          <strong className="min-w-0 break-words">{m.name}</strong>
          {m.id === data.group.memberId && (
            <span className="rounded-full bg-track px-2 py-0.5 text-meta font-semibold text-ink">
              {settings("you")}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-meta text-muted">
          {m.status === "active" && `${t(m.role === "owner" ? "owner" : "member")} · `}
          {balanceText(m)}
        </p>
      </div>
      {actions}
    </div>
  );

  return (
    <Panel tone="butter">
      <h2 className="font-bold">{t("members")}</h2>
      <div className="mt-2 divide-y divide-edge">
        {active.map((m) =>
          row(
            m,
            isOwner && m.id !== data.group.memberId && m.userId && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={busy}
                  aria-label={`${t("transfer")}: ${m.name}`}
                  onClick={() => void transfer(m)}
                >
                  {t("transfer")}
                </button>
                <button
                  type="button"
                  className={dangerClass}
                  disabled={busy || archived}
                  aria-label={`${t("remove")}: ${m.name}`}
                  onClick={() => void remove(m)}
                >
                  {t("remove")}
                </button>
              </div>
            ),
          ),
        )}
      </div>
      <OwnerOnlyNote data={data} action="members" />
      {isOwner && !archived && (
        <>
          <button
            type="button"
            className={`action-button ${primaryClass} mt-3`}
            disabled={busy}
            onClick={() => void invite()}
          >
            {t("invite")}
          </button>
          {delivery && !delivery.member && (
            <InviteDelivery
              key={delivery.token}
              token={delivery.token}
              groupName={data.group.name}
            />
          )}
          {open.length > 0 && (
            <ul className="mt-3 divide-y divide-edge">
              {open.map((i) => {
                // The day it expires where the reader is, not in UTC.
                const day = localCalendarDate(new Date(i.expiresAt));
                return (
                  <li
                    key={i.id}
                    className="flex items-center justify-between gap-3 py-2 text-body text-muted"
                  >
                    <span>
                      {settings("inviteExpires", {
                        date: fmt.shortDate(new Date(`${day}T12:00:00Z`)),
                      })}
                    </span>
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={busy}
                      onClick={() => void act({ type: "revoke", id: i.id })}
                    >
                      {t("revoke")}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {former.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-body font-semibold text-muted [&::-webkit-details-marker]:hidden">
            <ChevronRight
              size={14}
              aria-hidden="true"
              className="flex-none transition group-open:rotate-90"
            />
            {settings("formerMembers", { count: former.length })}
          </summary>
          <div className="divide-y divide-edge">
            {former.map((m) => (
              <div key={m.id}>
                {row(
                  m,
                  isOwner && m.userId && (
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={busy || archived}
                      aria-label={`${t("reactivate")}: ${m.name}`}
                      onClick={() => void invite(m)}
                    >
                      {t("reactivate")}
                    </button>
                  ),
                )}
                {delivery?.member?.id === m.id && (
                  <InviteDelivery
                    key={delivery.token}
                    token={delivery.token}
                    groupName={data.group.name}
                    onlyFor={m.name}
                  />
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </Panel>
  );
}
