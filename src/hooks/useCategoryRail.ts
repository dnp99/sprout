"use client";
import { useState } from "react";
import { useDesktop } from "./useDesktop";

/** Desktop Categories panel state, shared by Personal and Group Transactions.
 * Below Tailwind's `xl` an open panel leaves the table too narrow to read, so
 * it starts closed there. The reader's own choice wins from then on, at any
 * width, until the page is left. */
export function useCategoryRail() {
  const roomy = useDesktop(1280);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const collapsed = chosen ?? !roomy;
  return { collapsed, toggleCollapsed: () => setChosen(!collapsed) };
}
