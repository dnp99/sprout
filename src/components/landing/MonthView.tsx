import { Check } from "lucide-react";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { formatMoney } from "@/lib/format";
import { PreviewBar } from "./preview";
import { Container, SectionIntro } from "./ui";

const CATEGORIES: { emoji: string; name: string; spent: number; budget: number }[] = [
  { emoji: "🛒", name: "Groceries", spent: 38200, budget: 60000 },
  { emoji: "🍽️", name: "Dining out", spent: 14150, budget: 20000 },
  { emoji: "🚕", name: "Transport", spent: 9300, budget: 15000 },
];

const MONTHS: { label: string; cents: number }[] = [
  { label: "Jul", cents: 198000 },
  { label: "Aug", cents: 231000 },
  { label: "Sep", cents: 187000 },
  { label: "Oct", cents: 214000 },
  { label: "Nov", cents: 176000 },
];

const BILLS: { name: string; when: string; cents: number; done: boolean }[] = [
  { name: "Rent", when: "Dec 1", cents: 145000, done: true },
  { name: "Phone", when: "Dec 12", cents: 4500, done: true },
  { name: "Internet", when: "Dec 28", cents: 6500, done: false },
];

/** Three things to check during a month, divided by rules rather than boxed. */
export function MonthView() {
  const highest = Math.max(...MONTHS.map((month) => month.cents));
  return (
    <section id="month" className="py-16 sm:py-24">
      <Container>
        <SectionIntro title="Then check in when you need to">
          Your budget, past months and bills are each one tap away, on your phone or computer.
        </SectionIntro>
        <div className="mt-10 grid divide-y divide-edge border-y border-edge sm:mt-14 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <Panel title="Budget" body="Give each category a limit and see what remains.">
            <div className="space-y-4">
              {CATEGORIES.map((c) => (
                <div key={c.name}>
                  <div className="mb-2 flex items-center gap-2 text-[14px]">
                    <EntitySymbol emoji={c.emoji} size={16} />
                    <span className="flex-1 font-medium">{c.name}</span>
                    <span className="tabular-nums text-muted">
                      {formatMoney(c.budget - c.spent)} left
                    </span>
                  </div>
                  <PreviewBar percent={(c.spent / c.budget) * 100} />
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Trends" body="Compare months, categories and the places you go most.">
            <div className="flex h-[148px] items-end gap-3">
              {MONTHS.map((month, index) => (
                <div
                  key={month.label}
                  className="flex h-full flex-1 flex-col justify-end text-center"
                >
                  <span className="text-meta tabular-nums text-muted">
                    {formatMoney(month.cents, { compact: true })}
                  </span>
                  <span
                    className={`mt-1 block rounded-t-[5px] ${index === MONTHS.length - 1 ? "bg-primary" : "bg-track"}`}
                    style={{ height: `${(month.cents / highest) * 98}px` }}
                  />
                  <span className="mt-1.5 text-meta text-muted">{month.label}</span>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Bills" body="Keep track of what’s been paid and what’s still to come.">
            <ul className="space-y-1">
              {BILLS.map((bill) => (
                <li key={bill.name} className="flex min-h-11 items-center gap-3 text-[14px]">
                  <span
                    className={`checkbox-indicator flex h-6 w-6 flex-none items-center justify-center rounded-full ${bill.done ? "bg-primary text-onprimary" : "border border-control"}`}
                  >
                    {bill.done && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                  </span>
                  <span className="flex-1">
                    <span className="font-medium">{bill.name}</span>
                    <span className="block text-meta text-muted">
                      {bill.done ? "Paid" : "Due"} {bill.when}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(bill.cents)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <p className="mt-8 max-w-[68ch] text-[15px] leading-relaxed text-muted">
          Install Sprout from your browser to open it like any other app. Choose from three colour
          themes, each in light and dark, and use it in English, French, or Simplified or
          Traditional Chinese.
        </p>
      </Container>
    </section>
  );
}

function Panel({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-8 lg:px-8 lg:first:pl-0 lg:last:pr-0">
      <h3 className="text-[19px] font-bold tracking-tight">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted lg:min-h-[3.2em]">{body}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}
