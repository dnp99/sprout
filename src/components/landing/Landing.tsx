import { Faq, Pricing, Privacy } from "./Details";
import { Hero } from "./Hero";
import { MarketingShell } from "./MarketingShell";
import { MonthView } from "./MonthView";
import { SharedBudget } from "./SharedBudget";
import { WaysIn } from "./WaysIn";

/**
 * Public landing page shown at `/` to signed-out visitors (signed-in users are
 * redirected server-side, see `app/(public)/page.tsx`). A server component; only
 * the hero's `LedgerDemo` runs in the browser. See docs/landing-page.md.
 */
export function Landing() {
  return (
    <MarketingShell>
      <main>
        <Hero />
        <WaysIn />
        <SharedBudget />
        <MonthView />
        <Privacy />
        <Pricing />
        <Faq />
      </main>
    </MarketingShell>
  );
}
