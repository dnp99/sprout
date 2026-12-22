import { PreviewRow } from "./preview";
import { Container, SectionIntro } from "./ui";

interface Way {
  title: string;
  body: string;
  /** What the person provides, shown as they'd see it. */
  given: React.ReactNode;
  record: React.ComponentProps<typeof PreviewRow>;
}

const WAYS: Way[] = [
  {
    title: "Say it to Siri",
    body: "Set up the shortcut once, then speak. Amounts in words work too.",
    given: <Said>“Coffee shop, five dollars”</Said>,
    record: { emoji: "☕", name: "Coffee Shop", detail: "Coffee", amountCents: -500 },
  },
  {
    title: "Text it on WhatsApp",
    body: "Message Sprout like you’d message a friend. Reply U to undo.",
    given: <Said>lunch 18</Said>,
    record: { emoji: "🍽️", name: "Lunch", detail: "Dining out", amountCents: -1800 },
  },
  {
    title: "Photograph a receipt",
    body: "Sprout reads the shop, date and total. You check them before saving.",
    given: <ReceiptSlip />,
    record: { emoji: "🛒", name: "Maple Market", detail: "Groceries", amountCents: -8420 },
  },
  {
    title: "Import a bank file",
    body: "Any bank that exports CSV works. Review every row first; repeats are skipped.",
    given: (
      <code className="block break-words font-mono text-[13px] leading-relaxed text-ink">
        2026-12-04, CITY TRANSIT #1029, -31.00
      </code>
    ),
    record: { emoji: "🚕", name: "City Transit", detail: "Transport", amountCents: -3100 },
  },
];

/** What you give Sprout on the left, the record it becomes on the right. */
export function WaysIn() {
  return (
    <section id="add" className="border-t border-edge py-16 sm:py-24">
      <Container>
        <SectionIntro title="Add spending the way that suits the moment">
          However it arrives, it ends up as the same tidy record. Once you’ve picked a category for
          a place, Sprout fills it in next time.
        </SectionIntro>
        <ul className="mt-10 divide-y divide-edge border-y border-edge sm:mt-14">
          {WAYS.map((way) => (
            <li
              key={way.title}
              className="grid grid-cols-[minmax(0,1fr)] gap-5 py-7 lg:grid-cols-[1.1fr_1fr_1.1fr] lg:items-center lg:gap-10"
            >
              <div>
                <h3 className="text-[19px] font-bold tracking-tight">{way.title}</h3>
                <p className="mt-1.5 max-w-[42ch] text-[15px] leading-relaxed text-muted">
                  {way.body}
                </p>
              </div>
              <div>{way.given}</div>
              <div className="overflow-hidden rounded-[14px] border border-edge bg-card">
                <PreviewRow {...way.record} />
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Said({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded-[18px] rounded-bl-[5px] bg-track px-4 py-2.5 text-[15px] text-ink">
      {children}
    </span>
  );
}

function ReceiptSlip() {
  return (
    <div className="w-full max-w-[220px] border-x border-dashed border-muted px-4 py-1 text-[13px] text-ink">
      <div className="font-semibold">Maple Market</div>
      <div className="mt-1 flex justify-between text-muted">
        <span>12 items</span>
        <span className="tabular-nums">79.90</span>
      </div>
      <div className="flex justify-between text-muted">
        <span>Tax</span>
        <span className="tabular-nums">4.30</span>
      </div>
      <div className="mt-1 flex justify-between font-semibold">
        <span>Total</span>
        <span className="tabular-nums">84.20</span>
      </div>
    </div>
  );
}
