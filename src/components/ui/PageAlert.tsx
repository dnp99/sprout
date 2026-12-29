import { X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The one in-page message card: an icon, a bold outcome and a detail line, in
 * the toast's shape but the theme's accent, or red with `tone="error"` when
 * something failed. Toasts confirm what the reader just did; this is for things
 * they still need to know. Field errors stay beside their field instead. Colours live in `page-alert.css`.
 *
 * Pass `onClick` with `action` to make the whole card a button, or `onDismiss`
 * for a close button. With both, the card still opens from anywhere but the close
 * button: a button can't hold another, so the action is stretched over the card. */
export function PageAlert({
  icon,
  title,
  detail,
  className = "",
  tone,
  role = tone === "error" ? "alert" : "note",
  ...rest
}: {
  icon: LucideIcon;
  /** Leave out for a message of a sentence or two, which `detail` then carries alone. */
  title?: ReactNode;
  detail?: ReactNode;
  className?: string;
  tone?: "error";
  role?: "note" | "status" | "alert";
} & (
  | { onClick: () => void; action: string; onDismiss?: () => void; dismissLabel?: string }
  | { onDismiss?: () => void; dismissLabel?: string; onClick?: never }
)) {
  // An error has to be announced, which a button is not.
  if (rest.onClick && (rest.onDismiss || tone))
    return (
      <div
        role={role}
        data-tone={tone}
        className={`page-alert page-alert-opens rounded-[14px] ${className}`}
      >
        <PageAlertBody
          icon={icon}
          title={title}
          detail={detail}
          action={
            <button
              type="button"
              onClick={rest.onClick}
              className="page-alert-action page-alert-stretch text-body font-semibold"
            >
              {rest.action}
            </button>
          }
        />
        {rest.onDismiss && <PageAlertClose onClick={rest.onDismiss} label={rest.dismissLabel} />}
      </div>
    );
  if (rest.onClick)
    return (
      <button
        type="button"
        onClick={rest.onClick}
        className={`page-alert w-full rounded-[14px] pr-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}
      >
        <PageAlertBody
          icon={icon}
          title={title}
          detail={detail}
          action={<span className="page-alert-action text-body font-semibold">{rest.action}</span>}
        />
      </button>
    );
  return (
    <div role={role} data-tone={tone} className={`page-alert rounded-[14px] ${className}`}>
      <PageAlertBody icon={icon} title={title} detail={detail} />
      {rest.onDismiss && <PageAlertClose onClick={rest.onDismiss} label={rest.dismissLabel} />}
    </div>
  );
}

/** Icon, title and detail; shared with `PageAlertSummary`. */
export function PageAlertBody({
  icon: Icon,
  title,
  detail,
  role,
  action,
}: {
  icon: LucideIcon;
  title?: ReactNode;
  detail?: ReactNode;
  role?: "status";
  /** Beside the text, or under it when the card is too narrow for both. */
  action?: ReactNode;
}) {
  const text = (
    <>
      {title && <span className="block text-body font-semibold text-ink">{title}</span>}
      {detail && (
        <span
          className={`page-alert-detail block font-normal ${title ? "text-label" : "text-body"}`}
        >
          {detail}
        </span>
      )}
    </>
  );
  return (
    <>
      <span aria-hidden="true" className="page-alert-icon">
        <Icon size={18} strokeWidth={2} />
      </span>
      <span role={role} className="min-w-0 flex-1 break-words py-1">
        {action ? (
          <span className="page-alert-split">
            <span className="min-w-0">{text}</span>
            {action}
          </span>
        ) : (
          text
        )}
      </span>
    </>
  );
}

export function PageAlertClose({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="page-alert-close flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-ink"
    >
      <X size={16} strokeWidth={2} />
    </button>
  );
}
