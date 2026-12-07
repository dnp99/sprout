"use client";

import { NewTransactionDialog } from "@/components/shared/NewTransactionDialog";

/** Mobile uses the same dialog, fields and numbered keypad as desktop/Groups. */
export function Add() {
  return <NewTransactionDialog mobile />;
}
