"use client";

import { useRef, useState } from "react";
import { formatMoney } from "@/lib/format";
import {
  DEMO_BUDGET_CENTS,
  DEMO_EXAMPLES,
  DEMO_START,
  demoBudget,
  readDemoEntry,
  visibleEntries,
  type DemoEntry,
} from "@/lib/landing/demo";
import { PreviewBar, PreviewRow } from "./preview";

/** The hero: a small working ledger. Visitors type an expense as they'd text it
 *  and watch it become a record. State is local; nothing is sent or saved. */
export function LedgerDemo() {
  const [entries, setEntries] = useState<DemoEntry[]>(DEMO_START);
  const [text, setText] = useState("");
  const [hint, setHint] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const nextId = useRef(DEMO_START.length + 1);
  const budget = demoBudget(entries);
  const over = budget.leftCents < 0;

  const add = (value: string) => {
    const result = readDemoEntry(value, nextId.current);
    if ("hint" in result) {
      setHint(result.hint);
      return;
    }
    nextId.current += 1;
    const next = [result.entry, ...entries];
    const left = demoBudget(next).leftCents;
    setEntries(next);
    setText("");
    setHint("");
    setAnnouncement(
      `Added ${result.entry.merchant}, ${formatMoney(Math.abs(result.entry.amountCents))}. ${formatMoney(Math.abs(left))} ${left < 0 ? "over budget" : "left"}.`,
    );
  };

  return (
    <div className="landing-stage rounded-[24px] p-4 sm:p-7">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add(text);
        }}
      >
        <label htmlFor="ledger-demo" className="block text-[15px] font-semibold">
          Try it: what did you spend?
        </label>
        <div className="mt-3 flex gap-2 rounded-[16px] bg-card p-1.5">
          <input
            id="ledger-demo"
            type="text"
            value={text}
            maxLength={60}
            autoComplete="off"
            placeholder="lunch with Taylor 18"
            aria-describedby="ledger-demo-hint"
            aria-invalid={Boolean(hint)}
            onChange={(event) => {
              setText(event.target.value);
              setHint("");
            }}
            className="min-h-11 min-w-0 flex-1 rounded-[11px] bg-transparent px-3 text-control text-ink outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            className="min-h-11 flex-none rounded-[11px] bg-primary px-5 text-[14px] font-semibold text-onprimary transition hover:opacity-90"
          >
            Add
          </button>
        </div>
      </form>
      <p id="ledger-demo-hint" role="status" className="landing-stage-muted mt-2.5 text-body">
        {hint || "Or use one of these:"}
      </p>
      <div className="mt-1 flex flex-wrap gap-x-5">
        {DEMO_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => add(example)}
            className="min-h-11 text-[14px] font-medium underline decoration-1 underline-offset-4 transition hover:decoration-2"
          >
            {example}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-hidden rounded-[16px] bg-card text-ink">
        <div className="px-4 pb-4 pt-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-meta text-muted">{over ? "Over budget" : "Left this month"}</div>
              <div
                className={`mt-0.5 text-[30px] font-bold leading-none tracking-tight tabular-nums ${over ? "text-danger" : ""}`}
              >
                {formatMoney(Math.abs(budget.leftCents), { forceCents: true })}
              </div>
            </div>
            <div className="text-right text-meta tabular-nums text-muted">
              {formatMoney(budget.spentCents, { forceCents: true })} spent
              <br />
              of {formatMoney(DEMO_BUDGET_CENTS)}
            </div>
          </div>
          <div className="mt-3.5">
            <PreviewBar percent={budget.usedPercent} over={over} />
          </div>
        </div>
        {/* Always the same number of rows, so adding one never moves the page. */}
        <div className="divide-y divide-edge border-t border-edge">
          {visibleEntries(entries).map((entry) => (
            <PreviewRow
              key={entry.id}
              emoji={entry.emoji}
              name={entry.merchant}
              detail={`${entry.category}, ${entry.day.toLowerCase()}`}
              amountCents={entry.amountCents}
              isNew={entry.id > DEMO_START.length}
            />
          ))}
        </div>
      </div>
      <p className="landing-stage-muted mt-3 text-meta">
        This demo runs in your browser. Nothing you type is sent or saved.
      </p>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
