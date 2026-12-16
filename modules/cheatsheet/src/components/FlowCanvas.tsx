import { createContext, useContext, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { FlowchartBlock } from "../schema/cheatsheet";
import { layoutFlow, SHAPE, PAD, type PlacedNode } from "../lib/flow";
import { newId } from "../lib/ids";

/** Actions the editor provides to flowcharts on the page and in the sidebar. */
export interface FlowActionSet {
  /** Commit a new version of a flowchart as one undo step. */
  commit(next: FlowchartBlock): void;
  /** Open the right-click menu at a screen position. flowId is set when the click landed on a flowchart. */
  menu(x: number, y: number, flowId?: string): void;
  /** Open the flowchart editor for an existing flowchart. */
  edit(flowId: string): void;
}

export const FlowActions = createContext<FlowActionSet>({ commit: () => {}, menu: () => {}, edit: () => {} });

interface Props {
  b: FlowchartBlock;
  selected: boolean;
  onSelect(): void;
}

type Gesture =
  | { mode: "move"; id: string; dx: number; dy: number; moved: boolean; x: number; y: number }
  | { mode: "link"; from: string };

/** Minimum space between two nodes, in block units. */
const NODE_GAP = 8;

const ringStyle =(on: boolean): CSSProperties => ({ outline: on ? "2px solid var(--accent)" : "none", outlineOffset: 2, cursor: "default" });

/**
 * Interactive flowchart. Drag a node to move it. Drag from the dot under a node onto another node
 * to connect them. Each finished gesture is one undo step. Moves and links are written to the file.
 */
export function FlowView({ b, selected, onSelect }: Props) {
  const actions = useContext(FlowActions);
  const commit = actions.commit;
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [live, setLive] = useState<{ id: string; x: number; y: number } | null>(null);
  const [link, setLink] = useState<{ x: number; y: number } | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const base = layoutFlow(b);
  // While a node is dragged, lay the diagram out again with that node at its live position.
  const L = live
    ? layoutFlow({ ...b, nodes: b.nodes.map((n) => (n.id === live.id ? { ...n, x: live.x, y: live.y } : n)) })
    : base;

  if (L.nodes.length === 0) {
    return (
      <div onClick={(e) => { e.stopPropagation(); onSelect(); }} style={{ ...ringStyle(selected), padding: 8, fontSize: 12, color: "var(--muted)" }}>
        Empty flowchart. Add nodes in the Selected tab.
      </div>
    );
  }

  /** Pointer position in block units, using the drawn size of the SVG. */
  const toLocal = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left) * (L.width / r.width), y: (clientY - r.top) * (L.height / r.height) };
  };
  const nodeAt = (p: { x: number; y: number }, nodes: PlacedNode[]) =>
    nodes.find((n) => Math.abs(p.x - n.x) <= n.w / 2 && Math.abs(p.y - n.y) <= n.h / 2);

  const onNodeDown = (e: PointerEvent<SVGGElement>, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect();
    const n = base.nodes.find((x) => x.id === id);
    if (!n) return;
    const p = toLocal(e.clientX, e.clientY);
    gesture.current = { mode: "move", id, dx: p.x - n.x, dy: p.y - n.y, moved: false, x: n.x, y: n.y };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onPortDown = (e: PointerEvent<SVGCircleElement>, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    gesture.current = { mode: "link", from: id };
    setSource(id);
    setLink(toLocal(e.clientX, e.clientY));
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  /** Keep a dragged node inside the diagram's original bounds, so the drawing never shrinks. */
  /**
   * Where a dragged node should go. It stays inside the diagram and never overlaps another node.
   * If the full move would overlap, it slides along the axis that is still clear.
   */
  const movePosition = (g: Extract<Gesture, { mode: "move" }>, clientX: number, clientY: number) => {
    const n = base.nodes.find((x) => x.id === g.id);
    const p = toLocal(clientX, clientY);
    if (!n) return { x: g.x, y: g.y };
    const tx = Math.min(base.width - n.w / 2 - PAD, Math.max(n.w / 2 + PAD, p.x - g.dx));
    const ty = Math.min(base.height - n.h / 2 - PAD, Math.max(n.h / 2 + PAD, p.y - g.dy));
    const others = base.nodes.filter((o) => o.id !== n.id);
    const clear = (x: number, y: number) =>
      others.every((o) =>
        Math.abs(x - o.x) >= (n.w + o.w) / 2 + NODE_GAP || Math.abs(y - o.y) >= (n.h + o.h) / 2 + NODE_GAP,
      );
    if (clear(tx, ty)) return { x: tx, y: ty };
    if (clear(tx, g.y)) return { x: tx, y: g.y };
    if (clear(g.x, ty)) return { x: g.x, y: ty };
    return { x: g.x, y: g.y };
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g) return;
    const p = toLocal(e.clientX, e.clientY);
    if (g.mode === "move") {
      const at = movePosition(g, e.clientX, e.clientY);
      g.moved = true;
      g.x = at.x;
      g.y = at.y;
      setLive({ id: g.id, x: at.x, y: at.y });
    } else {
      setLink(p);
      const target = nodeAt(p, base.nodes);
      setHover(target && target.id !== g.from ? target.id : null);
    }
  };

  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    gesture.current = null;
    svgRef.current?.releasePointerCapture?.(e.pointerId);
    if (!g) return;
    if (g.mode === "move") {
      setLive(null);
      if (!g.moved) return;
      // Save every node's position, so the layout stays put after the move. The release point counts too.
      const end = movePosition(g, e.clientX, e.clientY);
      commit({
        ...b,
        nodes: b.nodes.map((n) => {
          const at = n.id === g.id ? end : base.nodes.find((p) => p.id === n.id);
          return at ? { ...n, x: Math.round(at.x), y: Math.round(at.y) } : n;
        }),
      });
      return;
    }
    const target = nodeAt(toLocal(e.clientX, e.clientY), base.nodes);
    setLink(null);
    setHover(null);
    setSource(null);
    if (!target || target.id === g.from) return;
    if (b.edges.some((x) => x.from === g.from && x.to === target.id)) return;
    // Save positions with the new connection, so adding a link does not re-flow the diagram.
    commit({
      ...b,
      nodes: b.nodes.map((n) => {
        const at = base.nodes.find((p) => p.id === n.id);
        return at ? { ...n, x: Math.round(at.x), y: Math.round(at.y) } : n;
      }),
      edges: [...b.edges, { id: newId("e"), from: g.from, to: target.id, label: "" }],
    });
  };

  const marker = `arr-${b.id}`;
  const srcNode = source ? L.nodes.find((n) => n.id === source) : undefined;

  return (
    <svg ref={svgRef} viewBox={`0 0 ${L.width} ${L.height}`} width="100%" role="img" aria-label="Flowchart"
      onClick={(e) => { e.stopPropagation(); onSelect(); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); actions.menu(e.clientX, e.clientY, b.id); }}
      onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      style={{ display: "block", margin: "0 0 calc(6px * var(--space))", maxWidth: L.width, touchAction: "none", userSelect: "none", ...ringStyle(selected) }}>
      <defs>
        <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" style={{ fill: "var(--text-color)" }} />
        </marker>
      </defs>
      {L.edges.map((e) => (
        <g key={e.id}>
          <path d={e.d} markerEnd={`url(#${marker})`} style={{ fill: "none", stroke: "var(--text-color)", strokeWidth: 1.4 }} />
          {e.label && <text x={e.lx} y={e.ly} style={{ fill: "var(--highlight)", fontSize: 11 }}>{e.label}</text>}
        </g>
      ))}
      {link && srcNode && (
        <line x1={srcNode.x} y1={srcNode.y + srcNode.h / 2} x2={link.x} y2={link.y}
          style={{ stroke: "var(--accent)", strokeWidth: 1.4, strokeDasharray: "4 3" }} />
      )}
      {L.nodes.map((n) => {
        const shape = SHAPE[n.kind];
        const style = { ...shape, strokeWidth: hover === n.id ? 3 : shape.strokeWidth };
        return (
          <g key={n.id} onPointerDown={(e) => onNodeDown(e, n.id)} style={{ cursor: "grab" }}>
            {n.kind === "decision" ? (
              <polygon style={style} points={`${n.x},${n.y - n.h / 2} ${n.x + n.w / 2},${n.y} ${n.x},${n.y + n.h / 2} ${n.x - n.w / 2},${n.y}`} />
            ) : (
              <rect style={style} x={n.x - n.w / 2} y={n.y - n.h / 2} width={n.w} height={n.h}
                rx={n.kind === "start" || n.kind === "end" ? n.h / 2 : 6} />
            )}
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="middle" style={{ fill: "var(--text-color)", fontSize: b.style.fontSize, pointerEvents: "none" }}>{n.label}</text>
          </g>
        );
      })}
      {selected && L.nodes.map((n) => (
        <circle key={`port-${n.id}`} cx={n.x} cy={n.y + n.h / 2} r={5}
          onPointerDown={(e) => onPortDown(e, n.id)}
          style={{ fill: "var(--accent)", stroke: "var(--bg, #0b0f14)", strokeWidth: 1.5, cursor: "crosshair" }} />
      ))}
    </svg>
  );
}
