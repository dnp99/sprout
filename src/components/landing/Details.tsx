import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { Container, SectionIntro, SignupCta } from "./ui";

const PRIVACY: [string, string][] = [
  [
    "No bank login",
    "Sprout never asks for your bank password. You add spending yourself or import a file you downloaded.",
  ],
  ["No ads, no selling", "We don’t sell your data or use what you spend to target ads."],
  [
    "AI only reads what it needs to",
    "Receipt photos, and notes or shop names Sprout can’t sort on its own, are sent to Anthropic’s AI. Sprout doesn’t keep the photo.",
  ],
  [
    "Yours to take or delete",
    "Export your transactions or delete your account from Settings at any time.",
  ],
];

/** Plain promises, including the one place data goes to another company. */
export function Privacy() {
  return (
    <section id="privacy" className="border-t border-edge py-16 sm:py-24">
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <SectionIntro title="What happens to your data">
          The short version. The{" "}
          <Link href="/privacy" className="font-medium text-primary underline underline-offset-4">
            Privacy Policy
          </Link>{" "}
          has the rest.
        </SectionIntro>
        <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 sm:grid-cols-2">
          {PRIVACY.map(([title, body]) => (
            <div key={title}>
              <dt className="text-[17px] font-bold tracking-tight">{title}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

const INCLUDED = [
  "Personal and shared budgets",
  "Siri and WhatsApp logging",
  "Receipt photos and bank file import",
  "Splitting and settling up",
  "Goals, bills and trends",
  "All your history",
];

/** One plan exists today, so it isn't dressed up as a comparison table. */
export function Pricing() {
  return (
    <section id="pricing" className="border-t border-edge py-16 sm:py-24">
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <SectionIntro title="Sprout is free">
            The core budget is free forever. We’re planning a paid Plus plan at $4 a month, but it
            isn’t available yet.
          </SectionIntro>
          <SignupCta className="mt-7 w-full sm:w-auto" />
        </div>
        <div>
          <h3 className="text-[17px] font-bold tracking-tight">Included today</h3>
          <ul className="mt-4 grid gap-x-10 sm:grid-cols-2">
            {INCLUDED.map((item) => (
              <li
                key={item}
                className="flex min-h-12 items-center gap-3 border-b border-edge text-[15px]"
              >
                <Check
                  size={17}
                  strokeWidth={2.4}
                  aria-hidden="true"
                  className="flex-none text-primary"
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

const FAQS: [string, string][] = [
  [
    "Can I bring my history from another app?",
    "Yes, if it exports CSV. Sprout recognizes files from Monarch, YNAB, Goodbudget, Mint and American Express. For anything else, you match the columns once during import.",
  ],
  [
    "Can people in my group see my personal spending?",
    "No. A group only sees what’s added to that group. You can choose to copy your share of group expenses into your own budget, and that copy is private to you.",
  ],
  [
    "Does everyone in a group need an account?",
    "Yes. Send them the invitation link and they can join after logging in or creating a free account.",
  ],
  [
    "Does it work offline?",
    "No. You can install Sprout like an app, but it needs a connection to load and save.",
  ],
  [
    "Which currency does it use?",
    "Canadian dollars. Amounts aren’t converted from other currencies.",
  ],
];

export function Faq() {
  return (
    <section id="faq" className="border-t border-edge py-16 sm:py-24">
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <SectionIntro title="Questions" />
        <div className="divide-y divide-edge border-y border-edge">
          {FAQS.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <Plus
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="flex-none text-muted transition-transform group-open:rotate-45"
                />
              </summary>
              <p className="max-w-[62ch] pb-5 text-[15px] leading-relaxed text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
