"use client";
import { BankReview } from "@/components/shared/bank-review/BankReview";
import { BankSignInAlert } from "@/components/shared/BankSignInAlert";
import { PersonalOverview } from "@/components/overview/PersonalOverview";

/** The mobile shell retains account/context navigation and the record composer. */
export function Home() {
  return (
    <div className="px-4 pt-1.5">
      <BankSignInAlert className="mb-2" mobile />
      <BankReview className="mb-2" mobile />
      <PersonalOverview mobile />
    </div>
  );
}
