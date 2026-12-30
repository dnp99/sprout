"use client";

import { Landmark, Megaphone, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatTimeAgo } from "@/lib/format";
import type { InboxItem } from "@/lib/inbox/dto";
import { useStore } from "@/state/store";

const icons = { announcement: Megaphone, group: Users, bank: Landmark };

/** What was new when the bell was opened, then what the person had already read. */
export function InboxList({
  items,
  onOpen,
}: {
  items: InboxItem[];
  onOpen: (href: string) => void;
}) {
  const t = useTranslations("inbox");
  const sections = [
    { label: t("new"), rows: items.filter((item) => item.unread) },
    { label: t("read"), rows: items.filter((item) => !item.unread) },
  ].filter(({ rows }) => rows.length);
  return sections.map(({ label, rows }) => (
    <section key={label} aria-label={label}>
      <h3 className="bg-track px-4 py-2 text-meta font-semibold text-muted">{label}</h3>
      <ul className="divide-y divide-edge">
        {rows.map((item) => (
          <li key={item.id}>
            <InboxRow item={item} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  ));
}

function InboxRow({ item, onOpen }: { item: InboxItem; onOpen: (href: string) => void }) {
  const locale = useStore((s) => s.locale);
  const Icon = icons[item.kind];
  const { href } = item;
  const content = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-track text-muted">
        <Icon size={16} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 break-words text-label font-semibold text-ink">
            {item.title}
          </span>
          <time dateTime={item.at} className="shrink-0 text-meta text-muted">
            {formatTimeAgo(new Date(item.at), locale)}
          </time>
        </span>
        {/* Line breaks typed into an announcement are kept. */}
        <span className="mt-0.5 block whitespace-pre-line break-words text-label text-muted">
          {item.body}
        </span>
      </span>
    </>
  );
  const className = "flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left";
  return href ? (
    <button
      type="button"
      onClick={() => onOpen(href)}
      className={`${className} hover:bg-track focus-visible:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
