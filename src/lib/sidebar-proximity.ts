export const SIDEBAR_COLLAPSED_WIDTH = 74;
export const SIDEBAR_EXPANDED_WIDTH = 248;
export const SIDEBAR_PROXIMITY_OPEN_BUFFER = 34;
export const SIDEBAR_PROXIMITY_CLOSE_BUFFER = 20;
export const SIDEBAR_OPEN_DELAY_MS = 40;
export const SIDEBAR_CLOSE_DELAY_MS = 140;
export const SIDEBAR_DESKTOP_MIN_WIDTH = 768;

export type SidebarAnchorRect = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type SidebarProximityInput = {
  pointerX: number;
  pointerY: number;
  isExpanded: boolean;
  anchorRect: SidebarAnchorRect;
  expandedWidth?: number;
  openBufferPx?: number;
  closeBufferPx?: number;
  pointerType?: string;
  buttons?: number;
  viewportWidth?: number;
};

export type SidebarProximityDecision = "expand" | "collapse" | "keep";

export function isPointerOverAnchor(
  pointerX: number,
  pointerY: number,
  anchorRect: SidebarAnchorRect
): boolean {
  return (
    pointerX >= anchorRect.left &&
    pointerX <= anchorRect.right &&
    pointerY >= anchorRect.top &&
    pointerY <= anchorRect.bottom
  );
}

export function evaluateSidebarProximity({
  pointerX,
  pointerY,
  isExpanded,
  anchorRect,
  expandedWidth = SIDEBAR_EXPANDED_WIDTH,
  openBufferPx = SIDEBAR_PROXIMITY_OPEN_BUFFER,
  closeBufferPx = SIDEBAR_PROXIMITY_CLOSE_BUFFER,
  pointerType = "mouse",
  buttons = 0,
  viewportWidth = 1440,
}: SidebarProximityInput): SidebarProximityDecision {
  if (viewportWidth < SIDEBAR_DESKTOP_MIN_WIDTH) {
    return isExpanded ? "collapse" : "keep";
  }

  if (pointerType === "touch") {
    return "keep";
  }

  if (buttons > 0) {
    return "keep";
  }

  if (pointerX < 0 || pointerY < 0) {
    return isExpanded ? "collapse" : "keep";
  }

  const verticalPad = 12;
  const withinVerticalBounds =
    pointerY >= anchorRect.top - verticalPad &&
    pointerY <= anchorRect.bottom + verticalPad;

  if (!isExpanded) {
    const openTriggerX = anchorRect.right + openBufferPx;
    if (withinVerticalBounds && pointerX <= openTriggerX) {
      return "expand";
    }
    return "keep";
  }

  const expandedRight = anchorRect.left + expandedWidth;
  const closeTriggerX = expandedRight + closeBufferPx;

  if (!withinVerticalBounds || pointerX > closeTriggerX) {
    return "collapse";
  }

  return "keep";
}
