import type { FlowchartBlock, FlowNodeKind } from "../schema/cheatsheet";

/** Node sizes in CSS px. Decision diamonds are wider and taller so their label fits. */
export const NODE = { w: 160, h: 44, dw: 170, dh: 64 } as const;
const GAP_X = 28;
const GAP_Y = 48;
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
/** Orthogonal route (SVG path data) from the source's bottom to the target's top, plus the label anchor. */
export interface PlacedEdge { id: string; label: string; d: string; lx: number; ly: number }
export interface FlowLayout { width: number; height: number; nodes: PlacedNode[]; edges: PlacedEdge[] }

/** Keep labels to one line. */
export function shortLabel(s: string): string {
  return s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL - 1)}…` : s;
}

/**
 * Place every node and route every edge. Nodes without saved x/y are laid out in rows by rank
 * (longest path from the sources). Nodes with x/y keep their saved position, clamped into the page.
 * Edges that point at unknown nodes are skipped. Cycles stop at the node count, so layout always ends.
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

  // Dense rows: a back-edge can push a node to a rank with no nodes above it, so no row may be missing.
  const maxRank = Math.max(0, ...rank.values());
  const rows: FlowchartBlock["nodes"][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const n of b.nodes) rows[rank.get(n.id) ?? 0].push(n);
  const size = (kind: FlowNodeKind) => (kind === "decision" ? { w: NODE.dw, h: NODE.dh } : { w: NODE.w, h: NODE.h });
  const rowWidth = rows.map((row) => row.reduce((sum, n) => sum + size(n.kind).w, 0) + Math.max(0, row.length - 1) * GAP_X);
  const innerW = Math.max(0, ...rowWidth);
  const rowH = NODE.dh;
  const rowsH = rows.length ? rows.length * rowH + (rows.length - 1) * GAP_Y : 0;

  const nodes: PlacedNode[] = [];
  const pos = new Map<string, PlacedNode>();
  rows.forEach((row, r) => {
    let x = PAD + (innerW - (rowWidth[r] ?? 0)) / 2;
    const rowCy = PAD + r * (rowH + GAP_Y) + rowH / 2;
    for (const n of row) {
      const s = size(n.kind);
      const autoX = x + s.w / 2;
      x += s.w + GAP_X;
      const placed: PlacedNode = {
        id: n.id, kind: n.kind, label: shortLabel(n.label), w: s.w, h: s.h,
        x: Math.max(s.w / 2, n.x ?? autoX),
        y: Math.max(s.h / 2, n.y ?? rowCy),
      };
      nodes.push(placed);
      pos.set(n.id, placed);
    }
  });

  const placedEdges: PlacedEdge[] = edges.flatMap((e) => {
    const a = pos.get(e.from);
    const c = pos.get(e.to);
    if (!a || !c) return [];
    const x1 = a.x;
    const y1 = a.y + a.h / 2;
    const x2 = c.x;
    const y2 = c.y - c.h / 2;
    const ym = (y1 + y2) / 2;
    const d = x1 === x2 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} L${x1},${ym} L${x2},${ym} L${x2},${y2}`;
    return [{ id: e.id, label: e.label, d, lx: (x1 + x2) / 2 + 6, ly: ym - 4 }];
  });

  const maxX = Math.max(innerW + PAD * 2, ...nodes.map((n) => n.x + n.w / 2 + PAD));
  const maxY = Math.max(rowsH + PAD * 2, ...nodes.map((n) => n.y + n.h / 2 + PAD));
  return {
    width: nodes.length ? maxX : 0,
    height: nodes.length ? maxY : 0,
    nodes,
    edges: placedEdges,
  };
}

/** Inline CSS for one shape, for the HTML export. */
export function shapeCss(kind: FlowNodeKind): string {
  const s = SHAPE[kind];
  return `fill:${s.fill};stroke:${s.stroke};stroke-width:${s.strokeWidth}`;
}
