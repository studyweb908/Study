import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRichMindMapTree,
  computeNotebookLmLayout,
  computeStageFitScale,
  formatMindMapMarkdownOutline,
  getChildNodes,
  getDefaultCollapsedNodeIds,
  getNodeBreadcrumbs,
  normalizeAiMindMapNodes,
} from "./mind-map-layout";

test("normalizeAiMindMapNodes preserves deep hierarchy, keyPoints, examples, and prevents cycles", () => {
  const normalized = normalizeAiMindMapNodes([
    {
      id: "root",
      label: "Cellular Respiration Overview",
      parentId: null,
      detail: "Multi-stage catabolic process converting glucose into usable ATP.",
      keyPoints: ["Occurs across cytosol and mitochondria", "Produces ~30-32 ATP per glucose"],
      examples: ["Aerobic respiration in skeletal muscle"],
    },
    {
      id: "b1",
      label: "Glycolysis Stage",
      parentId: "root",
      detail: "Ten-step enzymatic cleavage of 6-carbon glucose into two 3-carbon pyruvate molecules.",
      keyPoints: ["Oxygen-independent", "Net yield of 2 ATP and 2 NADH"],
    },
    {
      id: "b1-1",
      label: "Phosphofructokinase Regulation",
      parentId: "b1",
      detail: "Allosteric pacemaker enzyme controlling entry into energy payoff phase.",
      keyPoints: ["Inhibited by high ATP and citrate", "Activated by AMP"],
    },
    {
      id: "orphan",
      label: "Orphan Fallback Node",
      parentId: "missing-parent",
      detail: "Should reconnect safely to root.",
    },
  ]);

  assert.equal(normalized.length, 4);
  assert.equal(normalized[0].parentId, null);
  assert.deepEqual(normalized[0].keyPoints, [
    "Occurs across cytosol and mitochondria",
    "Produces ~30-32 ATP per glucose",
  ]);
  assert.deepEqual(normalized[0].examples, ["Aerobic respiration in skeletal muscle"]);
  assert.equal(normalized[3].parentId, "root");
});

test("computeNotebookLmLayout produces non-overlapping boxes across all branches without slicing off >4 branches", () => {
  const nodes = [
    { id: "root", label: "Machine Learning Systems", parentId: null, detail: "Root" },
    ...Array.from({ length: 6 }, (_, i) => ({
      id: `b${i + 1}`,
      label: `Branch Concept Number ${i + 1}`,
      parentId: "root",
      detail: `Description for branch ${i + 1}`,
      keyPoints: [`Key point A for branch ${i + 1}`, `Key point B for branch ${i + 1}`],
    })),
    { id: "b1-1", label: "Supervised Regression", parentId: "b1", detail: "Predicts continuous values." },
    { id: "b1-1-1", label: "Gradient Descent Step", parentId: "b1-1", detail: "Updates weights iteratively." },
  ];

  const tree = buildRichMindMapTree(nodes);
  assert.ok(tree);
  assert.equal(tree.children.length, 6);

  // Full expanded layout includes all 9 nodes (no 4-branch cap)
  const expandedLayout = computeNotebookLmLayout(tree, new Set());
  assert.equal(expandedLayout.placed.length, 9);
  assert.equal(expandedLayout.edges.length, 8);

  // Verify no two placed boxes overlap vertically/horizontally
  for (let i = 0; i < expandedLayout.placed.length; i += 1) {
    for (let j = i + 1; j < expandedLayout.placed.length; j += 1) {
      const a = expandedLayout.placed[i];
      const b = expandedLayout.placed[j];
      const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1;
      const overlapY = Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1;
      assert.equal(overlapX && overlapY, false, `Overlap detected between ${a.id} and ${b.id}`);
    }
  }

  // Collapsed layout hides children of collapsed branch cleanly
  const collapsedLayout = computeNotebookLmLayout(tree, new Set(["b1"]));
  assert.equal(collapsedLayout.placed.length, 7);
  const b1Node = collapsedLayout.placed.find((p) => p.id === "b1");
  assert.equal(b1Node?.isCollapsed, true);
  assert.equal(b1Node?.descendantCount, 2);
});

test("breadcrumb, child lookup, default collapse, and markdown export helpers work as expected", () => {
  const sample = Array.from({ length: 16 }, (_, idx) => {
    if (idx === 0) return { id: "root", label: "Root Topic", parentId: null, detail: "Central overview" };
    if (idx <= 4) return { id: `b${idx}`, label: `Branch ${idx}`, parentId: "root", detail: `D${idx}` };
    if (idx <= 12) {
      const p = ((idx - 5) % 4) + 1;
      return { id: `s${idx}`, label: `Subtopic ${idx}`, parentId: `b${p}`, detail: `Sub detail ${idx}` };
    }
    return {
      id: `d${idx}`,
      label: `Deep Leaf ${idx}`,
      parentId: "s5",
      detail: "Deep concept",
      keyPoints: ["Takeaway 1"],
    };
  });

  const breadcrumbs = getNodeBreadcrumbs(sample, "d13");
  assert.deepEqual(
    breadcrumbs.map((b) => b.id),
    ["root", "b1", "s5", "d13"]
  );
  assert.equal(getChildNodes(sample, "s5").length, 3);

  const defaultCollapsed = getDefaultCollapsedNodeIds(sample);
  assert.ok(defaultCollapsed.includes("s5"));
  assert.ok(!defaultCollapsed.includes("b1"));

  const md = formatMindMapMarkdownOutline("Bio Map", sample);
  assert.ok(md.includes("# Bio Map"));
  assert.ok(md.includes("Takeaway 1"));
});

test("computeStageFitScale fits wide multi-level mind maps cleanly on narrow mobile screens without clipping", () => {
  const mobileScale = computeStageFitScale(340, 310, 1080, 620, false);
  assert.ok(mobileScale < 0.4, `Expected mobile scale < 0.4 for 1080px map, got ${mobileScale}`);
  assert.ok(1080 * mobileScale <= 340 - 20, "Scaled content width must fit inside mobile stage");
  assert.ok(620 * mobileScale <= 310 - 28, "Scaled content height must fit inside mobile stage");

  const desktopScale = computeStageFitScale(1000, 600, 820, 420, false);
  assert.equal(desktopScale, 1.05);

  const extremeScale = computeStageFitScale(320, 260, 2200, 1400, false);
  assert.equal(extremeScale, 0.24);
  assert.equal(computeStageFitScale(0, 200, 800, 400, false), 1);
});
