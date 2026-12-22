import { LedgerDemo } from "./LedgerDemo";
import { Container, JumpCta, SignupCta } from "./ui";

/** The headline says what the demo beside it does. */
export function Hero() {
  return (
    <section id="top" className="pb-16 pt-10 sm:pt-16 lg:pb-24">
      <Container className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[1fr_1.02fr] lg:gap-14">
        <div>
          <h1 className="text-[40px] font-bold leading-[1.04] tracking-[-.03em] sm:text-[58px] lg:text-[66px]">
            <span className="block text-balance">Type what you spent.</span>{" "}
            <span className="block text-balance">See what’s left.</span>
          </h1>
          <p className="mt-5 max-w-[480px] text-[17px] leading-relaxed text-muted">
            Sprout turns everyday notes, receipts and bank files into a budget. Use it on your own,
            or share one with the people you live with.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <SignupCta />
            <JumpCta href="#groups">See shared budgets</JumpCta>
          </div>
          <p className="mt-4 text-[14px] text-muted">Free, with no bank login.</p>
        </div>
        <LedgerDemo />
      </Container>
    </section>
  );
}
