"use client";

import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSwipeUp } from "@/hooks/useSwipeUp";

/** Keep in step with the exit animation in toast.css. */
const TOAST_EXIT_MS = 150;

type ToastTone = "success" | "error";
type ToastAction = { label: string; onClick: () => void };
/** A plain sentence, or a short outcome with its specifics on a quieter line. */
type ToastContent = string | { title: string; detail: string };
type ToastMessage = {
  id: number;
  title: string;
  detail?: string;
  tone: ToastTone;
  /** At most two, e.g. "View" and "Undo" after a group share lands in Personal.
   * The last one is emphasised, so put the action that matters most there. */
  actions: ToastAction[];
};

const ToastContext = createContext<{
  showToast: (
    message: ToastContent,
    tone?: ToastTone,
    action?: ToastAction | ToastAction[],
    durationMs?: number,
  ) => void;
} | null>(null);

/** App-wide feedback that appears only after an API action settles. Individual
 * outcomes can request more time when the user needs to absorb a summary. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("mobile");
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const exitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(0);

  const remaining = useRef(0);
  const started = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);
  const held = useRef(false);
  const current = useRef<ToastMessage | null>(null);

  const dismiss = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    hovered.current = false;
    focused.current = false;
    held.current = false;
    if (!current.current) return;
    current.current = null;
    setLeaving(true);
    exitRef.current = setTimeout(() => {
      setToast(null);
      setLeaving(false);
    }, TOAST_EXIT_MS);
  }, []);
  const resume = useCallback(() => {
    if (hovered.current || focused.current || held.current) return;
    if (!current.current || timeoutRef.current) return;
    started.current = Date.now();
    timeoutRef.current = setTimeout(dismiss, remaining.current);
  }, [dismiss]);
  const pause = useCallback(() => {
    if (!timeoutRef.current) return;
    clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    remaining.current = Math.max(0, remaining.current - (Date.now() - started.current));
  }, []);
  const hold = useCallback(() => {
    held.current = true;
    pause();
  }, [pause]);
  const release = useCallback(() => {
    held.current = false;
    resume();
  }, [resume]);
  const swipe = useSwipeUp({ onSwipe: dismiss, onHold: hold, onRelease: release });
  const showToast = useCallback(
    (
      message: ToastContent,
      tone: ToastTone = "success",
      action?: ToastAction | ToastAction[],
      durationMs?: number,
    ) => {
      const actions = (Array.isArray(action) ? action : action ? [action] : []).slice(0, 2);
      const { title, detail } =
        typeof message === "string" ? { title: message, detail: undefined } : message;
      // Repeated feedback must not restart announcements or keep the same toast alive forever.
      const previous = current.current;
      if (
        previous?.title === title &&
        previous.detail === detail &&
        previous.tone === tone &&
        previous.actions.length === actions.length &&
        previous.actions.every(
          (a, i) => a.onClick === actions[i].onClick && a.label === actions[i].label,
        )
      )
        return;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      if (exitRef.current) clearTimeout(exitRef.current);
      // The replaced toast unmounts without leave/blur/up events, so its holds end here.
      hovered.current = false;
      focused.current = false;
      held.current = false;
      setLeaving(false);
      current.current = { id: ++nextId.current, title, detail, tone, actions };
      remaining.current = durationMs ?? (tone === "error" || actions.length ? 8000 : 3500);
      setToast(current.current);
      resume();
    },
    [resume],
  );
  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (exitRef.current) clearTimeout(exitRef.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          // A new message replays the entrance and drops any swipe offset.
          key={toast.id}
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live={toast.tone === "error" ? "assertive" : "polite"}
          aria-atomic="true"
          data-leaving={leaving}
          data-actions={toast.actions.length > 0}
          {...swipe}
          // Mouse only: a tap also fires "enter" but never "leave", which would
          // keep the toast on screen until the next tap elsewhere.
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return;
            hovered.current = true;
            pause();
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== "mouse") return;
            hovered.current = false;
            resume();
          }}
          onFocusCapture={() => {
            focused.current = true;
            pause();
          }}
          onBlurCapture={(event) => {
            if (event.currentTarget.contains(event.relatedTarget)) return;
            focused.current = false;
            resume();
          }}
          className="toast fixed inset-x-0 z-[100] mx-auto flex w-fit min-w-[min(280px,calc(100%-2rem))] max-w-[min(440px,calc(100%-2rem))] items-center gap-2.5 rounded-[14px] border border-edge bg-card py-1.5 pl-3.5 pr-1 shadow-lg"
        >
          {toast.tone === "success" ? (
            <CheckCircle2 size={18} className="flex-none text-green" />
          ) : (
            <CircleAlert size={18} className="flex-none text-danger" />
          )}
          <div className="min-w-0 flex-1 py-1 leading-5">
            <p className="text-body font-medium text-ink">{toast.title}</p>
            {toast.detail && (
              <p className="break-words text-meta leading-[18px] tabular-nums text-muted">
                {toast.detail}
              </p>
            )}
          </div>
          {toast.actions.length > 0 && (
            <div className="flex flex-none items-center">
              {toast.actions.map((action, index) => {
                const main = index === toast.actions.length - 1;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => {
                      // Dismiss first, so feedback shown by the action survives.
                      dismiss();
                      action.onClick();
                    }}
                    className="group flex min-h-11 min-w-11 items-center justify-center px-0.5 text-label font-semibold text-primary"
                  >
                    {/* The fill is 32px tall; the button around it keeps a 44px target. */}
                    <span
                      className={`flex h-8 items-center whitespace-nowrap rounded-[8px] px-2.5 ${main ? "bg-primary-soft group-hover:underline" : "group-hover:bg-track"}`}
                    >
                      {action.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label={t("dismiss")}
            className="toast-close flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-muted hover:bg-track hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider.");
  return context;
}
