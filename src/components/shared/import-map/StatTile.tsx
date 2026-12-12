"use client";

/** A small labelled count on a bg-bg tile, shared by the Map step (Ready /
 *  Skipped / To categorize) and the Done step (Added / AI / …). bg-bg rather
 *  than a hairline border so it reads in palettes with transparent borders. */
export function StatTile({
  label,
  value,
  tone = "muted",
}: {
  label: string;
  value: number;
  tone?: "good" | "warn" | "muted";
}) {
  const color = tone === "good" ? "text-green" : tone === "warn" ? "text-danger" : "text-ink";
  return (
    <div className="rounded-[12px] bg-bg px-3 py-2.5">
      <div className="text-[11px] font-semibold text-muted">{label}</div>
      <div className={`mt-0.5 text-[20px] font-bold tabular-nums tracking-[-.02em] ${color}`}>
        {value}
      </div>
    </div>
  );
}
