"use client";

import { Landmark, Megaphone, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatTimeAgo } from "@/lib/format";
import type { InboxItem } from "@/lib/inbox/dto";
import { inboxSections } from "@/lib/inbox/sections";
import { useStore } from "@/state/store";

const icons = { announcement: Megaphone, group: Users, bank: Landmark };

/** Grouped by age. A dot marks what was new when the bell was opened. */
export function InboxList({
  items,
  onOpen,
}: {
  items: InboxItem[];
  onOpen: (href: string) => void;
}) {
  const t = useTranslations("inbox");
  return inboxSections(items).map(({ key, rows }) => (
    <section key={key} aria-label={t(key)} className="pb-2">
      <h3 className="px-6 pb-1 pt-4 text-meta font-semibold text-muted lg:px-4">{t(key)}</h3>
      <ul>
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
  const t = useTranslations("inbox");
  const locale = useStore((s) => s.locale);
  const Icon = icons[item.kind];
  const { href } = item;
  const content = (
    <>
      <span className="feature-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-track text-muted">
        <Icon size={16} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-label font-semibold text-ink">{item.title}</span>
        {/* Line breaks typed into an announcement are kept. */}
        <span className="mt-0.5 block whitespace-pre-line break-words text-label text-ink">
          {item.body}
        </span>
        <time dateTime={item.at} className="mt-0.5 block text-meta text-muted">
          {formatTimeAgo(new Date(item.at), locale)}
        </time>
      </span>
      {item.unread && (
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-current text-primary">
          <span className="sr-only">{t("new")}</span>
        </span>
      )}
    </>
  );
  const className = "flex min-h-11 w-full items-start gap-3 px-6 py-2.5 text-left lg:px-4";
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
