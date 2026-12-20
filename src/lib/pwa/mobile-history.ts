const FIELD = "__sproutMobileLayers";
const handled = new WeakSet<Event>();
/** Events the layer stack has already settled, so asking early is idempotent. */
const settled = new WeakSet<Event>();
type Layer = { id: string; url: string; close: () => void; closing: boolean; popped: boolean };

/** Same-document layers use history only for UI state, never financial drafts.
 * Back dismisses the top layer without resetting the underlying Personal screen.
 * Route synchronization asks through `isMobileLayerBack`, which settles the event
 * first: Chrome fires window listeners in registration order even with `capture`,
 * and the controller registers later. Next's history state survives. */
export function createMobileHistory(win: Window) {
  const layers: Layer[] = [];
  let sequence = 0;
  const ids = () => {
    const value = win.history.state?.[FIELD];
    return Array.isArray(value) ? (value as string[]) : [];
  };
  const url = () => win.location.pathname + win.location.search + win.location.hash;
  /** `history.back()` is asynchronous: a second call before it lands would skip
   * past the entry below and leave the page. */
  let traversing = false;
  /** Consume the top entry once its layer was closed from the UI. Each traversal
   * lands in `pop`, which continues when the next entry is also closed. */
  const unwind = () => {
    win.requestAnimationFrame(() => {
      const top = layers.find((layer) => layer.id === ids()[ids().length - 1]);
      if (traversing || !top?.closing || top.popped || top.url !== url()) return;
      traversing = true;
      win.history.back();
    });
  };
  const pop = (event: Event) => {
    if (settled.has(event)) return;
    settled.add(event);
    traversing = false;
    const remaining = ids();
    const removed = layers.filter((layer) => !remaining.includes(layer.id));
    if (!removed.length) return;
    if (removed.every((layer) => layer.url === url())) handled.add(event);
    unwind();
    removed.reverse().forEach((layer) => {
      layer.popped = true;
      if (!layer.closing && layer.url === url()) layer.close();
      // Busy dialogs can decline close. Re-arm the layer after React commits,
      // rather than allowing the next Back to escape an in-flight operation.
      win.requestAnimationFrame(() => {
        if (!layer.closing && layer.url === url() && layers.includes(layer)) {
          layer.popped = false;
          win.history.pushState({ ...win.history.state, [FIELD]: [...ids(), layer.id] }, "");
        } else {
          const index = layers.indexOf(layer);
          if (index >= 0) layers.splice(index, 1);
        }
      });
    });
  };
  win.addEventListener("popstate", pop, true);
  return {
    open(close: () => void) {
      const layer: Layer = {
        id: `layer-${++sequence}-${Date.now()}`,
        url: url(),
        close,
        closing: false,
        popped: false,
      };
      // StrictMode may mount/unmount an effect in the same commit. Defer the
      // history entry until the next frame so a discarded mount leaves no entry.
      let registered = false;
      let frame = 0;
      const register = () => {
        if (layer.closing) return;
        // Finish a pending UI-close traversal before placing a new dialog on top.
        const top = layers.find((entry) => entry.id === ids()[ids().length - 1]);
        if (top?.closing && !top.popped) {
          frame = win.requestAnimationFrame(register);
          return;
        }
        registered = true;
        layers.push(layer);
        win.history.pushState({ ...win.history.state, [FIELD]: [...ids(), layer.id] }, "");
      };
      frame = win.requestAnimationFrame(register);
      return () => {
        layer.closing = true;
        win.cancelAnimationFrame(frame);
        if (!registered) return;
        // A confirmation and its editor can close together, in either order. A
        // covered entry waits until the ones above it are gone; dropping it here
        // would leave a Back that does nothing.
        if (!layer.popped && layer.url === url() && ids().includes(layer.id)) unwind();
        else if (!layer.popped) {
          win.history.replaceState(
            { ...win.history.state, [FIELD]: ids().filter((id) => id !== layer.id) },
            "",
          );
          const index = layers.indexOf(layer);
          if (index >= 0) layers.splice(index, 1);
        }
      };
    },
    abandon() {
      traversing = false;
      const owned = new Set(layers.map((layer) => layer.id));
      layers.forEach((layer) => {
        layer.closing = true;
        layer.popped = true;
      });
      layers.length = 0;
      win.history.replaceState(
        { ...win.history.state, [FIELD]: ids().filter((id) => !owned.has(id)) },
        "",
      );
    },
    settle: pop,
    dispose() {
      win.removeEventListener("popstate", pop, true);
    },
  };
}
let controller: ReturnType<typeof createMobileHistory> | undefined;
/** One controller coordinates nested account/editor dialogs in the same window. */
export function openMobileHistoryLayer(close: () => void) {
  controller ??= createMobileHistory(window);
  return controller.open(close);
}
/** Route synchronization must leave the background alone on a handled layer Back. */
export function isMobileLayerBack(event: Event) {
  controller?.settle(event);
  return handled.has(event);
}

/** New top-level routes replace transient UI metadata before Next pushes a path. */
export function abandonMobileHistoryLayers() {
  controller?.abandon();
}
