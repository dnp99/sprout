import type { Metadata } from "next";
import { RootDocument, sharedViewport } from "./root-document";

// Unmatched URLs sit outside both root layouts ((localized) and (public)), so
// without this file Next falls back to its unstyled black 404. Reuse the shared
// document so the page follows the saved theme and light/dark mode. It renders
// outside the intl provider, so the copy is plain English.
export const metadata: Metadata = { title: "Page not found · Sprout" };
export const viewport = sharedViewport;

export default function GlobalNotFound() {
  return (
    <RootDocument lang="en">
      <main className="flex min-h-dvh items-center justify-center bg-bg px-6 text-ink">
        <div className="w-full max-w-sm rounded-[14px] border border-edge bg-card p-6 text-center">
          <p className="text-sm font-semibold text-muted">404</p>
          <h1 className="mt-2 text-xl font-bold">Page not found</h1>
          <p className="mt-2 text-sm text-muted">This page doesn’t exist or has moved.</p>
          <a
            href="/home"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-onprimary"
          >
            Go to Sprout
          </a>
        </div>
      </main>
    </RootDocument>
  );
}
