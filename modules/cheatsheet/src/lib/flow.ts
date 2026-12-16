import type { FlowchartBlock, FlowNodeKind } from "../schema/cheatsheet";

/** Node sizes in CSS px. Decision diamonds are wider and taller so their label fits. */
export const NODE = { w: 160, h: 44, dw: 170, dh: 64 } as const;
const GAP_X = 28;
const GAP_Y = 48;
/** Length of the short stub drawn where a connection leaves or enters a node that is not on the next row. */
const STUB = 16;
export const PAD = 14;
const MAX_LABEL = 26;

/** Shape colours, shared by the canvas and the HTML export. Colours follow the page's theme variables. */
export const SHAPE: Record<FlowNodeKind, { fill: string; stroke: string; strokeWidth: number }> = {
  start: { fill: "color-mix(in srgb, var(--accent) 22%, transparent)", stroke: "var(--accent)", strokeWidth: 1.5 },
  end: { fill: "color-mix(in srgb, var(--accent) 22%, transparent)", stroke: "var(--accent)", strokeWidth: 1.5 },
  process: { fill: "transparent", stroke: "var(--text-color)", strokeWidth: 1.2 },
  decision: { fill: "transparent", stroke: "var(--highlight)", strokeWidth: 1.5 },
  alert: { fill: "rgba(239,68,68,0.18)", stroke: "#ef4444", strokeWidth: 1.5 },
};

/** Centre of a placed node, in block units. */
export interface PlacedNode { id: string; kind: FlowNodeKind; label: string; x: number; y: number; w: number; h: number }
/** Route (SVG path data) plus the label anchor. Stubs are short lines with a label naming the other end. */
export interface PlacedEdge { id: string; label: string; d: string; lx: number; ly: number }
export interface FlowLayout { width: number; height: number; nodes: PlacedNode[]; edges: PlacedEdge[] }

/** Keep labels to one line. */
export function shortLabel(s: string): string {
  return s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL - 1)}…` : s;
}

/**
 * Place every node and route every edge.
 *
 * - Nodes get a rank (longest path from the sources) and a row. Nodes in each row are ordered by their neighbours.
 * - A connection to the next row is a line. It runs in its own lane inside the gap, so lines do not overlap.
 * - A connection that skips rows, or points back up, is not drawn as a long line. It becomes two stubs:
 *   a short line under the source labelled "→ target", and a short line above the target labelled "← source".
 * - Saved x/y positions still override the automatic layout. Cycles stop at the node count.
 */
export function layoutFlow(b: FlowchartBlock): FlowLayout {
  const known = new Set(b.nodes.map((n) => n.id));
  const edges = b.edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);

  const rank = new Map<string, number>(b.nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < b.nodes.length; pass++) {
    let changed = false;
    for (const e of edges) {
      const next = (rank.get(e.from) ?? 0) + 1;
      if (next < b.nodes.length && next > (rank.get(e.to) ?? 0)) {
        rank.set(e.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const rk = (id: string) => rank.get(id) ?? 0;

  // Dense rows: a back-edge can push a node to a rank with no nodes above it, so no row may be missing.
  const maxRank = Math.max(0, ...rank.values());
  const size = (kind: FlowNodeKind) => (kind === "decision" ? { w: NODE.dw, h: NODE.dh } : { w: NODE.w, h: NODE.h });
  const rows: string[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const n of b.nodes) rows[rk(n.id)].push(n.id);

  // Only connections to the next row take part in ordering; the rest are stubs.
  const adjacent = edges.filter((e) => rk(e.to) === rk(e.from) + 1);
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const e of adjacent) {
    if (!up.has(e.to)) up.set(e.to, []);
    if (!down.has(e.from)) down.set(e.from, []);
    up.get(e.to)!.push(e.from);
    down.get(e.from)!.push(e.to);
  }

  // Order rows by the average position of neighbours, sweeping down and up a few times.
  const slot = new Map<string, number>();
  const reindex = () => rows.forEach((row) => row.forEach((id, i) => slot.set(id, i)));
  reindex();
  const order = (r: number, nbrs: Map<string, string[]>) => {
    const key = (id: string) => {
      const ns = nbrs.get(id) ?? [];
      return ns.length ? ns.reduce((s, n) => s + (slot.get(n) ?? 0), 0) / ns.length : (slot.get(id) ?? 0);
    };
    const keyed = rows[r].map((id) => ({ id, k: key(id) }));
    keyed.sort((a, c) => a.k - c.k);
    rows[r] = keyed.map((x) => x.id);
    rows[r].forEach((id, i) => slot.set(id, i));
  };
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let r = 1; r <= maxRank; r++) order(r, up);
    for (let r = maxRank - 1; r >= 0; r--) order(r, down);
  }

  // Horizontal placement: each row is centred, and its nodes are spaced evenly.
  const nodeById = new Map(b.nodes.map((n) => [n.id, n] as const));
  const rowWidth = rows.map((row) => row.reduce((s, id) => s + size(nodeById.get(id)!.kind).w, 0) + Math.max(0, row.length - 1) * GAP_X);
  const innerW = Math.max(0, ...rowWidth);
  const rowH = NODE.dh;
  const rowTop = (r: number) => PAD + r * (rowH + GAP_Y);
  const rowCy = (r: number) => rowTop(r) + rowH / 2;
  /** Centre line of the gap just below row r; lines to the next row run here. */
  const laneY = (r: number) => rowTop(r) + rowH + GAP_Y / 2;

  const nodes: PlacedNode[] = [];
  const placed = new Map<string, PlacedNode>();
  rows.forEach((row, r) => {
    let x = PAD + (innerW - (rowWidth[r] ?? 0)) / 2;
    for (const id of row) {
      const n = nodeById.get(id)!;
      const s = size(n.kind);
      const autoX = x + s.w / 2;
      x += s.w + GAP_X;
      const p: PlacedNode = {
        id: n.id, kind: n.kind, label: shortLabel(n.label), w: s.w, h: s.h,
        x: Math.max(s.w / 2, n.x ?? autoX),
        y: Math.max(s.h / 2, n.y ?? rowCy(r)),
      };
      nodes.push(p);
      placed.set(n.id, p);
    }
  });

  const edgeIndex = new Map(edges.map((e, i) => [e.id, i] as const));
  const rawEdges: PlacedEdge[] = edges.flatMap((e): PlacedEdge[] => {
    const a = placed.get(e.from);
    const c = placed.get(e.to);
    if (!a || !c) return [];
    const prefix = e.label ? `${e.label} ` : "";
    const startY = a.y + a.h / 2;
    const endY = c.y - c.h / 2;

    // Next row: a line in this connection's own lane, so neighbouring lines stay apart.
    if (rk(e.to) === rk(e.from) + 1) {
      const offset = (((edgeIndex.get(e.id) ?? 0) % 4) - 1.5) * 6;
      const lane = laneY(rk(e.from)) + offset;
      const d = a.x === c.x
        ? `M${a.x},${startY} L${c.x},${endY}`
        : `M${a.x},${startY} L${a.x},${lane} L${c.x},${lane} L${c.x},${endY}`;
      return [{ id: e.id, label: e.label, d, lx: (a.x + c.x) / 2 + 6, ly: lane - 4 }];
    }

    // Anything else: a stub under the source and a stub above the target, each naming the other end.
    const outEnd = startY + STUB;
    const inStart = endY - STUB;
    return [
      { id: `${e.id}:out`, label: `${prefix}→ ${shortLabel(c.label)}`, d: `M${a.x},${startY} L${a.x},${outEnd}`, lx: a.x + 6, ly: outEnd - 3 },
      { id: `${e.id}:in`, label: `${prefix}← ${shortLabel(a.label)}`, d: `M${c.x},${inStart} L${c.x},${endY}`, lx: c.x + 6, ly: inStart - 3 },
    ];
  });

  const placedEdges = separateLabels(rawEdges, nodes);
  const maxX = Math.max(innerW + PAD * 2, ...nodes.map((n) => n.x + n.w / 2 + PAD));
  const maxY = Math.max(rows.length ? rowTop(rows.length - 1) + rowH + PAD : 0, ...nodes.map((n) => n.y + n.h / 2 + PAD));
  return {
    width: nodes.length ? maxX : 0,
    height: nodes.length ? maxY : 0,
    nodes,
    edges: placedEdges,
  };
}

/** Approximate label box at the chart's default font size. Text width is estimated from its length. */
const CHAR_W = 6.4;
const LABEL_H = 12;

type Box = { x0: number; x1: number; y0: number; y1: number };
type Seg = [number, number, number, number];

/** Axis-aligned segments of an SVG path made of absolute M and L commands. */
function segmentsOf(d: string): Seg[] {
  const pts = [...d.matchAll(/[ML]\s*(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const segs: Seg[] = [];
  for (let k = 0; k < pts.length - 1; k++) segs.push([pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]]);
  return segs;
}

/** True if an axis-aligned segment touches a box. Its bounding box is exact for such segments. */
function segHits(s: Seg, b: Box): boolean {
  return Math.max(s[0], s[2]) >= b.x0 && Math.min(s[0], s[2]) <= b.x1 && Math.max(s[1], s[3]) >= b.y0 && Math.min(s[1], s[3]) <= b.y1;
}

function boxHits(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

/**
 * Place each edge label at the best nearby spot.
 *
 * Candidates are generated around the label's anchor: the same spot, to its left and right, and
 * several heights above and below. A candidate that overlaps a node or another label is rejected.
 * Each remaining candidate is scored: distance from the anchor is the main cost, and each line
 * it crosses adds a large cost. The lowest score wins. If nothing is clear, the anchor is kept.
 * Labels are placed in edge order, so earlier labels keep their spot.
 */
export function separateLabels(edges: PlacedEdge[], nodes: PlacedNode[] = []): PlacedEdge[] {
  const nodeBoxes: Box[] = nodes.map((n) => ({ x0: n.x - n.w / 2 - 2, x1: n.x + n.w / 2 + 2, y0: n.y - n.h / 2 - 2, y1: n.y + n.h / 2 + 2 }));
  const lines = edges.map((e) => ({ owner: e.id.split(":")[0], segs: segmentsOf(e.d) }));
  const placed: Box[] = [];
  const dys = [0, -12, 12, -24, 24, -36, 36];
  const dxs = [0, 40, -40, 80, -80];

  return edges.map((e) => {
    if (!e.label) return e;
    const w = e.label.length * CHAR_W;
    const owner = e.id.split(":")[0];
    const otherLines = lines.filter((l) => l.owner !== owner).flatMap((l) => l.segs);
    const boxAt = (x: number, y: number): Box => ({ x0: x, x1: x + w, y0: y - LABEL_H, y1: y + 2 });

    let best: { x: number; y: number; score: number } | null = null;
    const xCands = [e.lx, e.lx - w - 12, ...dxs.slice(1).map((dx) => e.lx + dx)];
    for (const x of xCands) {
      for (const dy of dys) {
        const y = e.ly + dy;
        const b = boxAt(x, y);
        if (nodeBoxes.some((n) => boxHits(b, n))) continue;
        if (placed.some((p) => boxHits(b, p))) continue;
        const crossings = otherLines.filter((s) => segHits(s, b)).length;
        const score = Math.abs(x - e.lx) + Math.abs(dy) * 1.5 + crossings * 200;
        if (!best || score < best.score) best = { x, y, score };
      }
    }
    const at = best ?? { x: e.lx, y: e.ly, score: 0 };
    placed.push(boxAt(at.x, at.y));
    return { ...e, lx: at.x, ly: at.y };
  });
}


/** Inline CSS for one shape, for the HTML export. */
export function shapeCss(kind: FlowNodeKind): string {
  const s = SHAPE[kind];
  return `fill:${s.fill};stroke:${s.stroke};stroke-width:${s.strokeWidth}`;
}
