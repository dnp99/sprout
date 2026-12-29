"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ReturnButton } from "@/components/shared/ReturnButton";
import { readReturn } from "@/lib/return-link";

/** Back to Settings, Home or wherever the link to Accounts was. From the sidebar the page
 *  appears before its address changes, so nothing is read until the address is right. */
export function AccountsReturn() {
  const pathname = usePathname();
  const [returns, setReturns] = useState(false);
  useEffect(() => {
    const read = () => setReturns(pathname === "/accounts" && readReturn());
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [pathname]);
  return returns && <ReturnButton />;
}
