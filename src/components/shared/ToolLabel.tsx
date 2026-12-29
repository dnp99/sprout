import type { ReactNode } from "react";

/** The words on a desktop Transactions toolbar button. `collapse` names the toolbar width
 * at which only the icon stays; from then on hovering or tabbing to the button shows the
 * name beneath it (desktop-transactions.css). The browser's own `title` would take a
 * second and never show for the keyboard. */
export function ToolLabel({
  collapse,
  children,
}: {
  collapse: "wide" | "medium";
  children: ReactNode;
}) {
  return (
    <>
      <span data-tool-label={collapse}>{children}</span>
      <ToolTip collapse={collapse}>{children}</ToolTip>
    </>
  );
}

/** Only the tooltip, for a button that shows something other than its name. */
export function ToolTip({
  collapse,
  children,
}: {
  /** "always" is for a button that is only ever an icon. */
  collapse: "wide" | "medium" | "always";
  children: ReactNode;
}) {
  return (
    <span data-tool-tip={collapse} aria-hidden="true">
      {children}
    </span>
  );
}
