"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { PreviewBar, PreviewRow } from "@/components/landing/preview";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { formatMoney } from "@/lib/format";
import type { AppLocale } from "@/lib/locale";
import { AuthFlow } from "./AuthFlow";

const BUDGET_CENTS = 240000;
const LEFT_CENTS = 91330;

/** The signed-out page at `/login`. */
export function AuthGate() {
  return (
    <AuthFrame>
      <AuthFlow />
    </AuthFrame>
  );
}

/** Shared by login and password recovery: the form, with a product preview beside
 *  it on desktop. One form serves every width, so resizing never loses typed text. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  const t = useTranslations("auth");
  return (
    <div className="landing-page flex min-h-[100svh] bg-bg text-ink">
      <AuthPreview />
      <main className="flex min-w-0 flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-8">
        <BrandLink
          label={t("homeLink")}
          className="self-start text-[19px] text-primary lg:hidden"
        />
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Same backdrop and record rows as the landing page's hero, so arriving here
 *  from it feels like one place. Fictional example data. */
function AuthPreview() {
  const t = useTranslations("auth");
  const locale = useLocale() as AppLocale;
  return (
    <aside className="landing-stage hidden flex-[1.05] flex-col px-12 py-10 lg:flex xl:px-16">
      <BrandLink label={t("homeLink")} className="self-start text-[21px]" />
      <div className="my-auto w-full max-w-[480px] py-10">
        <p className="text-balance text-[38px] font-bold leading-[1.1] tracking-tight xl:text-[44px]">
          {t("previewTitle")}
        </p>
        <p className="landing-stage-muted mt-4 max-w-[420px] text-[16px] leading-relaxed">
          {t("previewBody")}
        </p>
        <div aria-hidden="true" className="mt-9 overflow-hidden rounded-[16px] bg-card text-ink">
          <div className="p-4">
            <div className="text-meta text-muted">{t("previewLeft")}</div>
            <div className="mb-3.5 mt-0.5 text-[30px] font-bold leading-tight tracking-tight tabular-nums">
              {formatMoney(LEFT_CENTS, { forceCents: true, locale })}
            </div>
            <PreviewBar percent={((BUDGET_CENTS - LEFT_CENTS) / BUDGET_CENTS) * 100} />
          </div>
          <div className="divide-y divide-edge border-t border-edge">
            <PreviewRow
              emoji="☕"
              name={t("previewCoffee")}
              detail={t("previewPersonal")}
              amountCents={-450}
              locale={locale}
            />
            <PreviewRow
              emoji="🛒"
              name="Maple Market"
              detail={t("previewShared", { group: "Maple House" })}
              amountCents={-12640}
              locale={locale}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}

/** `/` is a separate root layout, so this is a full navigation by design. */
function BrandLink({ label, className }: { label: string; className: string }) {
  return (
    <Link
      href="/"
      aria-label={label}
      className={`flex min-h-11 items-center gap-1.5 font-bold tracking-tight ${className}`}
    >
      <EntitySymbol emoji="🌱" size={20} /> Sprout
    </Link>
  );
}
