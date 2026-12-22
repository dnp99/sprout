import Link from "next/link";
import { SIGNUP_HREF } from "@/lib/auth/entry";
import { AnchorLink } from "./AnchorLink";

/** Shared primitives for the marketing pages. All tokenized, so every visual
 *  theme and mode is covered without forking styles. */

export function Container({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto max-w-6xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

/** Section title with an optional plain sentence under it. Left-aligned: the page
 *  reads down one edge, like a ledger. */
export function SectionIntro({
  title,
  children,
  className = "",
}: {
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`max-w-[600px] ${className}`}>
      <h2 className="text-balance text-[29px] font-bold leading-[1.12] tracking-tight sm:text-[40px]">
        {title}
      </h2>
      {children && (
        <p className="mt-4 text-[16px] leading-relaxed text-muted sm:text-[17px]">{children}</p>
      )}
    </div>
  );
}

const CTA =
  "inline-flex min-h-12 items-center justify-center rounded-[14px] px-6 text-[15px] font-semibold transition";

/** Primary action: opens the sign-up form. */
export function SignupCta({ className = "" }: { className?: string }) {
  return (
    <Link
      href={SIGNUP_HREF}
      className={`${CTA} bg-primary text-onprimary hover:opacity-90 ${className}`}
    >
      Create account
    </Link>
  );
}

/** Secondary in-page jump (no history push, see AnchorLink). */
export function JumpCta({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnchorLink
      href={href}
      className={`${CTA} border border-edge bg-card text-ink hover:border-muted ${className}`}
    >
      {children}
    </AnchorLink>
  );
}
