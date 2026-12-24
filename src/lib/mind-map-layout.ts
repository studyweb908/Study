export type RawMindMapNodeInput = {
  id?: string | null;
  label?: string | null;
  parentId?: string | null;
  detail?: string | null;
  keyPoints?: unknown;
  examples?: unknown;
};

export type NormalizedMindMapNode = {
  id: string;
  label: string;
  parentId: string | null;
  detail: string;
  keyPoints?: string[];
  examples?: string[];
};

export type MindMapTreeNode = {
  id: string;
  label: string;
  parentId: string | null;
  detail: string;
  keyPoints: string[];
  examples: string[];
  depth: number;
  branchIndex: number;
  descendantCount: number;
  children: MindMapTreeNode[];
};

export type PlacedMindMapNode = {
  id: string;
  label: string;
  lines: string[];
  detail: string;
  keyPoints: string[];
  examples: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  role: "root" | "branch" | "subtopic" | "leaf";
  colorIndex: number;
  childCount: number;
  descendantCount: number;
  isCollapsed: boolean;
};

export type MindMapEdge = {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  colorIndex: number;
};

export type MindMapTreeLayout = {
  placed: PlacedMindMapNode[];
  edges: MindMapEdge[];
  width: number;
  height: number;
};

function cleanStringList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    const text = String(entry ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Normalizes AI-generated or manually edited mind map nodes into an acyclic,
 * well-connected tree preserving descriptive details, keyPoints, and examples.
 */
export function normalizeAiMindMapNodes(
  rawNodes: RawMindMapNodeInput[] | undefined | null,
  maxNodes = 32
): NormalizedMindMapNode[] {
  if (!Array.isArray(rawNodes)) return [];
  const cap = Math.max(2, Math.min(48, maxNodes));
  const preliminary: NormalizedMindMapNode[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < rawNodes.length && preliminary.length < cap; i += 1) {
    const raw = rawNodes[i];
    if (!raw || typeof raw.label !== "string") continue;
    const label = raw.label.replace(/\s+/g, " ").trim().slice(0, 96);
    if (!label) continue;

    let id = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!id) {
      id = preliminary.length === 0 ? "root" : `node-${preliminary.length + 1}`;
    }
    if (seenIds.has(id)) {
      id = `${id}-${preliminary.length + 1}`;
    }
    seenIds.add(id);

    const detail =
      typeof raw.detail === "string"
        ? raw.detail.replace(/\s+/g, " ").trim().slice(0, 1200)
        : "";
    const keyPoints = cleanStringList(raw.keyPoints, 6, 260);
    const examples = cleanStringList(raw.examples, 4, 260);

    preliminary.push({
      id,
      label,
      parentId:
        typeof raw.parentId === "string" && raw.parentId.trim()
          ? raw.parentId.trim()
          : null,
      detail,
      ...(keyPoints.length > 0 ? { keyPoints } : {}),
      ...(examples.length > 0 ? { examples } : {}),
    });
  }

  if (preliminary.length === 0) return [];

  // Ensure a single root node exists
  let rootIndex = preliminary.findIndex((n) => n.id === "root" || n.parentId === null);
  if (rootIndex === -1) rootIndex = 0;
  if (rootIndex !== 0) {
    const [rootItem] = preliminary.splice(rootIndex, 1);
    preliminary.unshift(rootItem);
  }

  const rootId = preliminary[0].id;
  preliminary[0].parentId = null;
  const validIdSet = new Set(preliminary.map((n) => n.id));

  for (let i = 1; i < preliminary.length; i += 1) {
    const item = preliminary[i];
    if (!item.parentId || !validIdSet.has(item.parentId) || item.parentId === item.id) {
      item.parentId = rootId;
    }
  }

  // Break any indirect cycles so tree walkers always terminate cleanly
  const parentMap = new Map(preliminary.map((n) => [n.id, n.parentId]));
  for (let i = 1; i < preliminary.length; i += 1) {
    const visited = new Set<string>([preliminary[i].id]);
    let cursor = preliminary[i].parentId;
    while (cursor) {
      if (visited.has(cursor)) {
        preliminary[i].parentId = rootId;
        parentMap.set(preliminary[i].id, rootId);
        break;
      }
      visited.add(cursor);
      cursor = parentMap.get(cursor) ?? null;
    }
  }

  return preliminary;
}

export function buildRichMindMapTree(
  nodes: RawMindMapNodeInput[] | undefined | null
): MindMapTreeNode | null {
  const normalized = normalizeAiMindMapNodes(nodes, 48);
  if (normalized.length === 0) return null;

  const map = new Map<string, MindMapTreeNode>();
  for (const n of normalized) {
    map.set(n.id, {
      id: n.id,
      label: n.label,
      parentId: n.parentId,
      detail: n.detail,
      keyPoints: n.keyPoints ? [...n.keyPoints] : [],
      examples: n.examples ? [...n.examples] : [],
      depth: 0,
      branchIndex: -1,
      descendantCount: 0,
      children: [],
    });
  }

  const root = map.get(normalized[0].id)!;
  for (let i = 1; i < normalized.length; i += 1) {
    const item = normalized[i];
    const node = map.get(item.id)!;
    const parent = (item.parentId && map.get(item.parentId)) || root;
    parent.children.push(node);
  }

  function annotate(node: MindMapTreeNode, depth: number, branchIdx: number): number {
    node.depth = depth;
    node.branchIndex = branchIdx;
    let total = 0;
    node.children.forEach((child, idx) => {
      const childBranch = depth === 0 ? idx : branchIdx;
      total += 1 + annotate(child, depth + 1, childBranch);
    });
    node.descendantCount = total;
    return total;
  }

  annotate(root, 0, -1);
  return root;
}

/**
 * Collapses grandchildren branches (depth >= 2 nodes that have children) initially
 * when the tree is large so users can explore interactively without visual clutter.
 */
export function getDefaultCollapsedNodeIds(
  nodes: RawMindMapNodeInput[] | undefined | null
): string[] {
  const tree = buildRichMindMapTree(nodes);
  if (!tree) return [];
  const totalCount = 1 + tree.descendantCount;
  if (totalCount <= 14) return [];

  const collapsed: string[] = [];
  function walk(node: MindMapTreeNode) {
    if (node.depth >= 2 && node.children.length > 0) {
      collapsed.push(node.id);
      return;
    }
    node.children.forEach(walk);
  }
  walk(tree);
  return collapsed;
}

export function getNodeBreadcrumbs(
  nodes: RawMindMapNodeInput[] | undefined | null,
  targetId: string
): NormalizedMindMapNode[] {
  const normalized = normalizeAiMindMapNodes(nodes, 48);
  const byId = new Map(normalized.map((n) => [n.id, n]));
  const chain: NormalizedMindMapNode[] = [];
  const seen = new Set<string>();
  let curr = byId.get(targetId);
  while (curr && !seen.has(curr.id)) {
    seen.add(curr.id);
    chain.unshift(curr);
    curr = curr.parentId ? byId.get(curr.parentId) : undefined;
  }
  return chain;
}

export function getChildNodes(
  nodes: RawMindMapNodeInput[] | undefined | null,
  parentId: string
): NormalizedMindMapNode[] {
  const normalized = normalizeAiMindMapNodes(nodes, 48);
  return normalized.filter((n) => n.parentId === parentId);
}

function wrapLabelLines(label: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [label];
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else if (!current) {
      lines.push(word.slice(0, maxCharsPerLine));
      current = "";
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length >= maxCharsPerLine - 1 ? `${last.slice(0, maxCharsPerLine - 1)}…` : `${last}…`;
  }
  return lines;
}

function measureNodeBox(
  node: MindMapTreeNode,
  compact: boolean
): { w: number; h: number; lines: string[]; role: PlacedMindMapNode["role"] } {
  const role: PlacedMindMapNode["role"] =
    node.depth === 0
      ? "root"
      : node.depth === 1
        ? "branch"
        : node.children.length > 0
          ? "subtopic"
          : "leaf";

  if (compact) {
    const lines = wrapLabelLines(node.label, role === "root" ? 16 : 15, 2);
    const maxLen = Math.max(...lines.map((l) => l.length), 6);
    const w = Math.min(132, Math.max(72, maxLen * 5.2 + 18));
    const h = lines.length > 1 ? 32 : 24;
    return { w, h, lines, role };
  }

  const maxChars = role === "root" ? 24 : 26;
  const lines = wrapLabelLines(node.label, maxChars, 3);
  const longest = Math.max(...lines.map((l) => l.length), 10);
  const charW = role === "root" ? 7.4 : 6.7;
  const hasMetaBadge = node.keyPoints.length > 0 || node.children.length > 0;
  const minW = role === "root" ? 176 : 168;
  const maxW = role === "root" ? 236 : 240;
  const w = Math.min(maxW, Math.max(minW, Math.round(longest * charW + 34)));
  const lineHeight = role === "root" ? 17 : 15;
  const badgeExtra = hasMetaBadge ? 14 : 0;
  const h = Math.max(role === "root" ? 54 : 46, 20 + lines.length * lineHeight + badgeExtra);
  return { w, h, lines, role };
}

/**
 * Computes a collision-free left-to-right hierarchical tree layout inspired by NotebookLM.
 * Every visible subtree gets vertical space equal to its stacked descendant leaves so nodes never overlap.
 */
export function computeNotebookLmLayout(
  root: MindMapTreeNode,
  collapsedIds: ReadonlySet<string> = new Set(),
  compact = false
): MindMapTreeLayout {
  const placed: PlacedMindMapNode[] = [];
  const edges: MindMapEdge[] = [];

  const horizontalGap = compact ? 28 : 54;
  const verticalGap = compact ? 10 : 18;
  const padX = compact ? 14 : 36;
  const padY = compact ? 12 : 34;

  // Determine visible children and depth-wise column widths
  const maxColumnWidth = new Map<number, number>();
  const boxCache = new Map<
    string,
    { w: number; h: number; lines: string[]; role: PlacedMindMapNode["role"] }
  >();

  function getVisibleChildren(node: MindMapTreeNode): MindMapTreeNode[] {
    if (compact) {
      if (node.depth === 0) return node.children.slice(0, 4);
      if (node.depth === 1) return node.children.slice(0, 2);
      return [];
    }
    if (collapsedIds.has(node.id)) return [];
    return node.children;
  }

  function measureSubtree(node: MindMapTreeNode): number {
    const box = measureNodeBox(node, compact);
    boxCache.set(node.id, box);
    maxColumnWidth.set(node.depth, Math.max(maxColumnWidth.get(node.depth) || 0, box.w));

    const visibleChildren = getVisibleChildren(node);
    if (visibleChildren.length === 0) {
      return box.h;
    }
    let childrenSum = 0;
    visibleChildren.forEach((child, idx) => {
      childrenSum += measureSubtree(child);
      if (idx > 0) childrenSum += verticalGap;
    });
    return Math.max(box.h, childrenSum);
  }

  const totalTreeHeight = measureSubtree(root);

  // Compute left-edge X per depth based on widest box in prior depth + horizontalGap + toggle allowance
  const columnStartX = new Map<number, number>();
  const maxDepth = Math.max(...Array.from(maxColumnWidth.keys()), 0);
  let cursorX = padX;
  for (let d = 0; d <= maxDepth; d += 1) {
    columnStartX.set(d, cursorX);
    cursorX += (maxColumnWidth.get(d) || 180) + horizontalGap;
  }

  function placeSubtree(node: MindMapTreeNode, topY: number, slotHeight: number) {
    const box = boxCache.get(node.id)!;
    const x = (columnStartX.get(node.depth) || padX) + box.w / 2;
    const y = topY + slotHeight / 2;

    placed.push({
      id: node.id,
      label: node.label,
      lines: box.lines,
      detail: node.detail,
      keyPoints: node.keyPoints,
      examples: node.examples,
      x,
      y,
      w: box.w,
      h: box.h,
      depth: node.depth,
      role: box.role,
      colorIndex: node.branchIndex < 0 ? -1 : node.branchIndex,
      childCount: node.children.length,
      descendantCount: node.descendantCount,
      isCollapsed: !compact && collapsedIds.has(node.id),
    });

    const visibleChildren = getVisibleChildren(node);
    if (visibleChildren.length === 0) return;

    const childHeights = visibleChildren.map((child) => computeVisibleHeight(child));
    const totalChildrenH =
      childHeights.reduce((acc, h) => acc + h, 0) +
      Math.max(0, visibleChildren.length - 1) * verticalGap;

    let childTop = y - totalChildrenH / 2;
    visibleChildren.forEach((child, idx) => {
      const ch = childHeights[idx];
      const childBox = boxCache.get(child.id)!;
      const childX = (columnStartX.get(child.depth) || padX) + childBox.w / 2;
      const childY = childTop + ch / 2;

      edges.push({
        id: `${node.id}->${child.id}`,
        fromId: node.id,
        toId: child.id,
        x1: x + box.w / 2,
        y1: y,
        x2: childX - childBox.w / 2,
        y2: childY,
        colorIndex: child.branchIndex < 0 ? 0 : child.branchIndex,
      });

      placeSubtree(child, childTop, ch);
      childTop += ch + verticalGap;
    });
  }

  function computeVisibleHeight(node: MindMapTreeNode): number {
    const box = boxCache.get(node.id)!;
    const visibleChildren = getVisibleChildren(node);
    if (visibleChildren.length === 0) return box.h;
    const childrenSum =
      visibleChildren.reduce((acc, c) => acc + computeVisibleHeight(c), 0) +
      Math.max(0, visibleChildren.length - 1) * verticalGap;
    return Math.max(box.h, childrenSum);
  }

  placeSubtree(root, padY, totalTreeHeight);

  const width = Math.max(compact ? 320 : 640, cursorX - horizontalGap + padX);
  const height = Math.max(compact ? 140 : 320, totalTreeHeight + padY * 2);
  return { placed, edges, width, height };
}

export function computeStageFitScale(
  stageWidth: number,
  stageHeight: number,
  contentWidth: number,
  contentHeight: number,
  compact = false
): number {
  if (
    !Number.isFinite(stageWidth) ||
    !Number.isFinite(stageHeight) ||
    !Number.isFinite(contentWidth) ||
    !Number.isFinite(contentHeight) ||
    stageWidth <= 0 ||
    stageHeight <= 0 ||
    contentWidth <= 0 ||
    contentHeight <= 0
  ) {
    return 1;
  }

  const horizontalPad = compact ? 20 : 28;
  const verticalPad = compact ? 16 : 36;
  const availW = Math.max(80, stageWidth - horizontalPad);
  const availH = Math.max(80, stageHeight - verticalPad);
  const raw = Math.min(availW / contentWidth, availH / contentHeight);

  if (compact) {
    return Math.min(1, Math.max(0.18, raw));
  }
  return Math.min(1.05, Math.max(0.24, raw));
}

export function formatMindMapMarkdownOutline(
  title: string,
  nodes: RawMindMapNodeInput[] | undefined | null
): string {
  const tree = buildRichMindMapTree(nodes);
  if (!tree) return `# ${title}\n`;

  const lines: string[] = [`# ${title}`, ""];

  function walk(node: MindMapTreeNode, prefix: string, level: number) {
    const indent = "  ".repeat(level);
    const heading = prefix ? `${prefix} **${node.label}**` : `**${node.label}**`;
    lines.push(`${indent}- ${heading}`);
    if (node.detail) {
      lines.push(`${indent}  ${node.detail}`);
    }
    if (node.keyPoints.length > 0) {
      for (const kp of node.keyPoints) {
        lines.push(`${indent}  * Key point: ${kp}`);
      }
    }
    if (node.examples.length > 0) {
      for (const ex of node.examples) {
        lines.push(`${indent}  * Example: ${ex}`);
      }
    }
    node.children.forEach((child, idx) => {
      const childPrefix = prefix ? `${prefix}.${idx + 1}` : `${idx + 1}`;
      walk(child, childPrefix, level + 1);
    });
  }

  walk(tree, "", 0);
  return lines.join("\n");
}
