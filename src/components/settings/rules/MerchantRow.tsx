import type { ReactNode } from "react";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import type { RuleCategory } from "./types";

/** Merchant over its category, with whatever that list lets you do at the end. */
export function MerchantRow({
  merchant,
  category,
  fallback,
  actions,
  children,
}: {
  merchant: string;
  category?: RuleCategory;
  /** Shown when the rule's category was deleted. */
  fallback?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="border-t border-edge py-2 first:border-t-0">
      <div className="flex min-h-11 items-center gap-3">
        <span className="flex w-6 flex-none justify-center text-muted">
          <EntitySymbol emoji={category?.emoji ?? ""} color={category?.color} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-body font-semibold text-ink">{merchant}</p>
          <p className="break-words text-meta text-muted">{category?.label ?? fallback}</p>
        </div>
        {actions && <div className="flex flex-none items-center">{actions}</div>}
      </div>
      {children}
    </li>
  );
}
