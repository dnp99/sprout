const GAP = 6;
const MARGIN = 12;
const MIN_WIDTH = 340;
/** Room for the title, search and about five categories. */
const FULL_HEIGHT = 440;
/** Below this the title and search leave too little list to scroll. */
const COMFORTABLE_HEIGHT = 360;

export type PickerPosition = {
  left: number;
  width: number;
  maxHeight: number;
  /** One of these anchors the edge beside the field, so a short result list stays
   *  attached to it whichever way the menu opened. */
  top?: number;
  bottom?: number;
};

/** Opens below the field, or above it when below is cramped and above has more room.
 *  The field itself always stays visible. */
export function pickerPosition(
  field: Pick<DOMRect, "left" | "top" | "bottom" | "width">,
  viewport: { width: number; height: number },
): PickerPosition {
  const width = Math.min(Math.max(field.width, MIN_WIDTH), viewport.width - MARGIN * 2);
  const left = Math.max(MARGIN, Math.min(field.left, viewport.width - width - MARGIN));
  const below = viewport.height - field.bottom - GAP - MARGIN;
  const above = field.top - GAP - MARGIN;
  return below < COMFORTABLE_HEIGHT && above > below
    ? {
        left,
        width,
        maxHeight: Math.min(FULL_HEIGHT, above),
        bottom: viewport.height - field.top + GAP,
      }
    : { left, width, maxHeight: Math.min(FULL_HEIGHT, below), top: field.bottom + GAP };
}
