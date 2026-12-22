import { formatMoney } from "@/lib/format";
import { allocate } from "@/lib/groups/accounting";
import { PreviewBar, PreviewRow } from "./preview";
import { Container } from "./ui";

const EXPENSE_CENTS = 12640;
/** Split by the app's own allocation, so the example always adds up. */
const SHARES = allocate(EXPENSE_CENTS, [
  { memberId: "Alex", weight: 6000 },
  { memberId: "Taylor", weight: 4000 },
]);

const POINTS: [string, string][] = [
  [
    "Split it your way",
    "Equally, by percent, by amount or by shares, for a category or one expense.",
  ],
  ["Settle up when you like", "Sprout works out who owes whom and keeps a record of repayments."],
  [
    "Keep your own budget separate",
    "The group never sees your personal records. You can copy your share across.",
  ],
];

/** Groups: one household expense, split and settled. */
export function SharedBudget() {
  const owed = SHARES.find((share) => share.memberId === "Taylor")?.amountCents ?? 0;
  return (
    <section id="groups" className="landing-stage py-16 sm:py-24">
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div>
          <h2 className="text-balance text-[29px] font-bold leading-[1.12] tracking-tight sm:text-[40px]">
            One budget for the whole household
          </h2>
          <p className="landing-stage-muted mt-4 max-w-[520px] text-[16px] leading-relaxed sm:text-[17px]">
            Start a group and send a link. Everyone adds to the same budget, and nobody has to keep
            the spreadsheet.
          </p>
          <dl className="mt-8 space-y-5">
            {POINTS.map(([title, body]) => (
              <div key={title}>
                <dt className="text-[16px] font-semibold">{title}</dt>
                <dd className="landing-stage-muted mt-1 max-w-[50ch] text-[15px] leading-relaxed">
                  {body}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="overflow-hidden rounded-[20px] bg-card text-ink">
          <div className="px-5 pb-4 pt-5">
            <div className="text-[17px] font-bold tracking-tight">Maple House</div>
            <div className="mt-0.5 text-[14px] text-muted">Alex and Taylor</div>
          </div>
          <div className="border-y border-edge px-1">
            <PreviewRow
              emoji="🛒"
              name="Maple Market"
              detail="Groceries, paid by Alex"
              amountCents={-EXPENSE_CENTS}
            />
          </div>
          <div className="space-y-4 px-5 py-5">
            {SHARES.map((share) => (
              <div key={share.memberId}>
                <div className="mb-2 flex justify-between text-[14px]">
                  <span>
                    <span className="font-semibold">{share.memberId}</span>
                    <span className="text-muted"> covers {share.weight / 100}%</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(share.amountCents, { forceCents: true })}
                  </span>
                </div>
                <PreviewBar percent={share.weight / 100} />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4 bg-primary-soft px-5 py-4 text-[15px]">
            <span className="font-medium">Taylor owes Alex</span>
            <span className="text-[20px] font-bold tabular-nums">
              {formatMoney(owed, { forceCents: true })}
            </span>
          </div>
        </div>
      </Container>
    </section>
  );
}
