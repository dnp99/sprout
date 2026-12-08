"use client";

import { TransactionTools } from "@/components/shared/TransactionTools";
import { MonthStepper } from "@/components/shared/MonthStepper";
import type { MobileScreen } from "@/lib/types";

const PRIMARY_SCREENS = new Set<MobileScreen>(["home", "history", "trends", "bills"]);

/** These screens place controls or content directly beneath account identity.
 * The shell skips its generic top padding so the screen can own that spacing. */
export function hasMobileHeader(screen: MobileScreen): boolean {
  return PRIMARY_SCREENS.has(screen);
}

/** Period and utility controls live below the shared page/account identity. */
export function MobileHeader({ screen }: { screen: MobileScreen }) {
  if (!PRIMARY_SCREENS.has(screen)) return null;

  if (screen === "home" || screen === "trends") return null;

  // The Transactions title and space badge live beside the account avatar.
  // Keep the period and existing tools on their own bounded control row.
  if (screen === "history")
    return (
      <header className="mobile-transaction-header px-4">
        <MonthStepper compact ledger />
        <TransactionTools mobile />
      </header>
    );

  return (
    <header className="mobile-transaction-header px-4 pb-3.5">
      <div className="flex min-w-0 items-center gap-2">
        <MonthStepper compact showToday defaultToCurrent />
      </div>
    </header>
  );
}
