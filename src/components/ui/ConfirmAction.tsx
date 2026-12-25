"use client";

import { useState, type ButtonHTMLAttributes, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "./ConfirmDialog";

/** Defer the original action until confirmation; cancellation performs no mutation. */
export function ConfirmAction({
  href,
  onClick,
  children,
  portalContainer,
  message,
  confirmLabel,
  destructive = true,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  href?: string;
  /** What the action does, when repeating its label isn't enough. The label becomes the title. */
  message?: string;
  confirmLabel?: string;
  /** False for an action named after what it means, where deleting is a consequence:
   *  the trigger keeps its own colours and only the confirmation is red. */
  destructive?: boolean;
  portalContainer?: (trigger: HTMLButtonElement) => HTMLElement | null;
}) {
  const t = useTranslations("destructiveAction");
  const [pending, setPending] = useState<MouseEvent<HTMLButtonElement> | true | null>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const label =
    props["aria-label"] ?? props.title ?? (typeof children === "string" ? children : t("delete"));
  return (
    <>
      {href ? (
        <a
          href={href}
          role={props.role}
          className={props.className}
          aria-label={props["aria-label"]}
          onClick={(event) => {
            event.preventDefault();
            setPending(true);
          }}
        >
          {children}
        </a>
      ) : (
        <button
          {...props}
          data-destructive-action={destructive ? "" : undefined}
          type={props.type ?? "button"}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setContainer(portalContainer?.(event.currentTarget) ?? null);
            setPending(event);
          }}
        >
          {children}
        </button>
      )}
      {pending &&
        createPortal(
          <div
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <ConfirmDialog
              title={message ? label : t("title")}
              message={message ?? t("message", { action: label })}
              confirmLabel={confirmLabel ?? t("confirm")}
              cancelLabel={t("cancel")}
              onCancel={() => setPending(null)}
              onConfirm={() => {
                const event = pending;
                setPending(null);
                if (href) window.location.assign(href);
                else if (event !== true) onClick?.(event);
              }}
            />
          </div>,
          // Nested overlays can keep confirmation above their own content and in theme.
          container ?? document.body,
        )}
    </>
  );
}
