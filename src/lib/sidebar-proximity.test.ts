import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateSidebarProximity,
  isPointerOverAnchor,
  SIDEBAR_EXPANDED_WIDTH,
  SIDEBAR_PROXIMITY_CLOSE_BUFFER,
  SIDEBAR_PROXIMITY_OPEN_BUFFER,
  type SidebarAnchorRect,
} from "./sidebar-proximity";

const anchorRect: SidebarAnchorRect = {
  left: 12,
  right: 86,
  top: 12,
  bottom: 888,
};

test("expands when cursor approaches within proximity buffer of collapsed rail", () => {
  // Outside the 86px rail, inside 86 + 34 = 120px proximity zone
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 86 + SIDEBAR_PROXIMITY_OPEN_BUFFER - 4,
      pointerY: 320,
      isExpanded: false,
      anchorRect,
    }),
    "expand"
  );

  // Directly over the rail also triggers expand
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 48,
      pointerY: 320,
      isExpanded: false,
      anchorRect,
    }),
    "expand"
  );
  assert.equal(isPointerOverAnchor(48, 320, anchorRect), true);
  assert.equal(isPointerOverAnchor(104, 320, anchorRect), false);
});

test("stays collapsed when cursor is outside proximity zone", () => {
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 86 + SIDEBAR_PROXIMITY_OPEN_BUFFER + 1,
      pointerY: 320,
      isExpanded: false,
      anchorRect,
    }),
    "keep"
  );
});

test("uses hysteresis to stay open across full expanded drawer width plus grace buffer", () => {
  const expandedRight = anchorRect.left + SIDEBAR_EXPANDED_WIDTH; // 260
  // Inside expanded drawer (beyond collapsed open zone, still inside expanded panel)
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 210,
      pointerY: 320,
      isExpanded: true,
      anchorRect,
    }),
    "keep"
  );

  // Inside grace buffer just past expanded right edge
  assert.equal(
    evaluateSidebarProximity({
      pointerX: expandedRight + SIDEBAR_PROXIMITY_CLOSE_BUFFER,
      pointerY: 320,
      isExpanded: true,
      anchorRect,
    }),
    "keep"
  );

  // Past grace buffer collapses cleanly
  assert.equal(
    evaluateSidebarProximity({
      pointerX: expandedRight + SIDEBAR_PROXIMITY_CLOSE_BUFFER + 1,
      pointerY: 320,
      isExpanded: true,
      anchorRect,
    }),
    "collapse"
  );
});

test("ignores touch pointers and active drag/selection gestures", () => {
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 40,
      pointerY: 320,
      isExpanded: false,
      anchorRect,
      pointerType: "touch",
    }),
    "keep"
  );

  assert.equal(
    evaluateSidebarProximity({
      pointerX: 40,
      pointerY: 320,
      isExpanded: false,
      anchorRect,
      buttons: 1,
    }),
    "keep"
  );
});

test("collapses on narrow viewports or when pointer leaves viewport", () => {
  assert.equal(
    evaluateSidebarProximity({
      pointerX: 40,
      pointerY: 320,
      isExpanded: true,
      anchorRect,
      viewportWidth: 390,
    }),
    "collapse"
  );

  assert.equal(
    evaluateSidebarProximity({
      pointerX: -1,
      pointerY: 320,
      isExpanded: true,
      anchorRect,
    }),
    "collapse"
  );
});
