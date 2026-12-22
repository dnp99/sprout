"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { localCalendarDate } from "@/lib/calendar";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { Panel, buttonClass } from "./ui";

/** Reveal audit history locally so loading older events never interrupts current edits. */
export function GroupActivityHistory({ data }: { data: GroupSnapshot }) {
  const t = useTranslations("groups");
  const fmt = useFormatters();
  const [visible, setVisible] = useState(10);
  // The server already returns newest-first history capped at 100; also cap at the view boundary.
  const events = data.activity.slice(0, 100);
  const days: { day: string; events: typeof events }[] = [];
  for (const event of events.slice(0, visible)) {
    // The reader's own day, so the heading agrees with the times under it.
    const day = localCalendarDate(new Date(event.createdAt));
    const last = days[days.length - 1];
    if (last?.day === day) last.events.push(event);
    else days.push({ day, events: [event] });
  }
  const heading = (day: string) => {
    const noon = `${day}T12:00:00Z`;
    return day.slice(0, 4) === localCalendarDate().slice(0, 4)
      ? fmt.txnDate(noon)
      : fmt.txnSearchDate(noon);
  };
  return (
    <Panel tone="peach">
      <h2 className="font-bold">{t("activity")}</h2>
      {days.map(({ day, events: list }) => (
        <section key={day} className="mt-4">
          <h3 className="text-label font-semibold text-muted">{heading(day)}</h3>
          <ul className="mt-1 divide-y divide-edge">
            {list.map((event) => (
              <li
                key={event.id}
                className="flex items-baseline justify-between gap-3 py-2 text-body"
              >
                <div className="min-w-0 break-words [overflow-wrap:anywhere]">
                  <strong>
                    {data.members.find((member) => member.id === event.actorId)?.name ??
                      t("formerMember")}
                  </strong>{" "}
                  · {t(`events.${event.action}`)}
                  {event.subject && <>: {event.subject}</>}
                  {event.reason && <p className="text-meta text-muted">{event.reason}</p>}
                </div>
                <time
                  dateTime={event.createdAt}
                  className="flex-none text-meta tabular-nums text-muted"
                >
                  {new Date(event.createdAt).toLocaleTimeString(fmt.locale, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {visible < events.length && (
        <button
          type="button"
          className={`${buttonClass} mt-4 w-full`}
          onClick={() => setVisible((count) => Math.min(count + 10, 100))}
        >
          {t("activityLoadMore")} <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </Panel>
  );
}
