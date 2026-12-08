import type { ReactNode } from "react";
import type { MOBILE_LEDGER_TABS } from "./ledger-navigation";

type Destination = (typeof MOBILE_LEDGER_TABS)[number]["id"];

const body = "var(--nav-art-body)";
const accent = "var(--nav-art-accent)";
const highlight = "var(--nav-art-highlight)";

const art = {
  transactions: (
    <>
      <path fill={highlight} d="M6 2.8h9.2L19 6.6v14.6l-3-1.5-3 1.5-3-1.5-4 1.5Z" />
      <path fill={accent} d="M15.2 2.8v3.8H19Z" />
      <path d="M9 8.4h3.5M9 11.8h6.9" />
      <path fill={body} d="M9 15.1h6.9v2.5H9z" />
    </>
  ),
  budget: (
    <>
      <rect
        x="5"
        y="4.4"
        width="13.8"
        height="7"
        rx="1.6"
        fill={highlight}
        transform="rotate(-9 12 8)"
      />
      <rect x="3.1" y="8.3" width="17.2" height="12" rx="2.6" fill={body} />
      <path d="M5.4 11.1h7.1" />
      <path fill={accent} d="M15.6 12.5h5.6v4h-5.6a2 2 0 1 1 0-4Z" />
      <circle cx="16.3" cy="14.5" r=".75" fill="currentColor" stroke="none" />
    </>
  ),
  overview: (
    <>
      <path fill={body} d="M5.1 11.1 12 5.5l6.9 5.6v9.7H5.1z" />
      <path fill={accent} d="M2.4 11.3 12 3l9.6 8.3-1.8 2.1L12 6.8l-7.8 6.6z" />
      <path fill={highlight} d="M8.2 20.8v-6.3h4.4v6.3" />
      <rect x="15.1" y="13.9" width="1.8" height="2.1" rx=".35" fill={highlight} />
    </>
  ),
  trends: (
    <>
      <rect x="3.2" y="12.3" width="4.25" height="7.8" rx="1.1" fill={accent} />
      <rect x="9.85" y="8.15" width="4.25" height="11.95" rx="1.1" fill={body} />
      <rect x="16.5" y="3.85" width="4.25" height="16.25" rx="1.1" fill={highlight} />
      <path d="M2.5 20.1h19" />
    </>
  ),
  settings: (
    <>
      <path
        fill={body}
        d="m10 2 4 0 .3 2.4 1.8.8 2-1.4 2.1 2.1-1.4 2 .8 1.8 2.4.3v4l-2.4.3-.8 1.8 1.4 2-2.1 2.1-2-1.4-1.8.8L14 22h-4l-.3-2.4-1.8-.8-2 1.4-2.1-2.1 1.4-2-.8-1.8L2 14v-4l2.4-.3.8-1.8-1.4-2 2.1-2.1 2 1.4 1.8-.8Z"
      />
      <circle cx="12" cy="12" r="4.45" fill={accent} />
      <circle cx="12" cy="12" r="1.85" fill={highlight} />
    </>
  ),
} satisfies Record<Destination, ReactNode>;

/** Each navigation illustration takes its ink and fills from the active ledger's theme. */
export function MobileNavIllustration({ destination }: { destination: Destination }) {
  return (
    <svg
      className="mobile-nav-illustration"
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {art[destination]}
    </svg>
  );
}
