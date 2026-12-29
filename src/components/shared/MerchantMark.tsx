"use client";
import { useState } from "react";
import { useMerchantLogo } from "@/lib/merchant-logos/client";
import { recordName } from "@/lib/record-name";

/** Logos drawn before, so a row scrolled back into view doesn't flash its letter. */
const drawn = new Set<string>();

/** A store's logo, or its first letter until that has loaded and where there is none. For
 *  desktop rows, whose category column already has the emoji. */
export function MerchantMark({ name }: { name: string }) {
  const logo = useMerchantLogo(name);
  const [loaded, setLoaded] = useState<string | null>(null);
  const ready = !!logo && (loaded === logo || drawn.has(logo));
  return (
    <span
      aria-hidden="true"
      data-merchant-mark
      className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-track text-[11px] font-semibold text-ink"
    >
      {!ready && [...recordName(name.trim())][0]}
      {logo && (
        // Already small and cached for good, so there is nothing to optimize.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logo}
          alt=""
          width={32}
          height={32}
          className={`absolute inset-0 h-full w-full object-cover ${ready ? "" : "opacity-0"}`}
          onLoad={() => {
            drawn.add(logo);
            setLoaded(logo);
          }}
        />
      )}
    </span>
  );
}
