"use client";

import type { ReactNode } from "react";
import { Modal } from "@/components/ui/overlays";
import { pieSlices } from "@/lib/pie-slices";
import { BreakdownList, type BreakdownListProps } from "./BreakdownList";
import { SpendingPie } from "./SpendingPie";
import { FULL_PIE_SLICES } from "./trends-ui";
import { useRingPick } from "./useRingPick";

/** A closer look at one chart. It lies over the page, so closing it returns to the
 * same place, period and filters; records open on top of it. */
export function TrendsFullScreen({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      width={1400}
      className="trends-fullscreen"
      mobileFullScreen
    >
      {children}
    </Modal>
  );
}

/** The ring with twice the slices, and every row beside it (below it on phones). */
export function FullRing({
  totalCents,
  ...list
}: Omit<BreakdownListProps, "slices" | "linkRow"> & { totalCents: number }) {
  const slices = pieSlices(list.rows, FULL_PIE_SLICES);
  const { pick, linkRow } = useRingPick(slices);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-10">
      <div className="lg:sticky lg:top-0">
        <SpendingPie
          full
          slices={slices}
          pick={pick}
          totalCents={totalCents}
          nameOf={list.nameOf}
          onOpen={list.onOpen}
        />
      </div>
      <BreakdownList {...list} slices={FULL_PIE_SLICES} linkRow={linkRow} />
    </div>
  );
}
