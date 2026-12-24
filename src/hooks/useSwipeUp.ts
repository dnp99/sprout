import { useMemo, useRef, type MouseEvent, type PointerEvent } from "react";

/** Travel before a press counts as a drag, so taps on buttons stay taps. */
const DRAG_START_PX = 6;
const DISMISS_PX = 28;

/** Touch/pen swipe-up-to-dismiss. The element follows the finger through the
 * `--swipe-y` custom property, so the caller's CSS owns the transform and the
 * exit animation can continue from wherever the finger let go. Mouse input is
 * ignored: pointer users have a close button and may be selecting a target. */
export function useSwipeUp({
  onSwipe,
  onHold,
  onRelease,
}: {
  onSwipe: () => void;
  onHold: () => void;
  onRelease: () => void;
}) {
  const start = useRef<{ id: number; y: number } | null>(null);
  const dragged = useRef(false);

  return useMemo(() => {
    const finish = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
      if (start.current?.id !== event.pointerId) return;
      const travel = start.current.y - event.clientY;
      start.current = null;
      if (!cancelled && dragged.current && travel >= DISMISS_PX) return onSwipe();
      event.currentTarget.style.removeProperty("--swipe-y");
      onRelease();
    };
    return {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        dragged.current = false;
        if (event.pointerType === "mouse" || start.current) return;
        start.current = { id: event.pointerId, y: event.clientY };
        onHold();
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (start.current?.id !== event.pointerId) return;
        const offset = event.clientY - start.current.y;
        if (!dragged.current) {
          if (Math.abs(offset) < DRAG_START_PX) return;
          dragged.current = true;
          // Captured only once dragging: capturing on press would retarget taps.
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        event.currentTarget.style.setProperty("--swipe-y", `${Math.min(0, offset)}px`);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => finish(event, false),
      onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event, true),
      // A swipe that began on Undo must not also press it.
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!dragged.current) return;
        dragged.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    };
  }, [onSwipe, onHold, onRelease]);
}
