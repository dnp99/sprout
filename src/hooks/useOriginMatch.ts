"use client";
import { useMemo } from "react";
import { originMatch } from "@/lib/transactions/origin";
import { useStore } from "@/state/store";
import { useBankStatus } from "./useBankSync";

/** The applied "Added from" filter, ready to test records with. */
export function useOriginMatch() {
  const origin = useStore((s) => s.txnOrigin);
  const status = useBankStatus();
  return useMemo(() => originMatch(origin, status), [origin, status]);
}
