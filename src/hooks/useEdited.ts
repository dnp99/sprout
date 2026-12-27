"use client";
import { useState } from "react";

/** Whether any value differs from when the form opened, so Save can stay off until there
 *  is something to save. Undoing an edit by hand counts as no change. Pass plain values,
 *  with money as cents so "20" and "20.00" are the same. */
export function useEdited(values: Record<string, string | number | boolean>): boolean {
  const [opened] = useState(values);
  return Object.keys(values).some((key) => values[key] !== opened[key]);
}
