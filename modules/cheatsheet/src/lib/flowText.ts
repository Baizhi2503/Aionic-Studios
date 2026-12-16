import type { FlowchartBlock, FlowNodeKind } from "../schema/cheatsheet";
import { newId } from "./ids";

/**
 * Text syntax for flowcharts. One statement per line:
 *
 *   (Start) -> <Port open?>          start or end (decided by connections)
 *   <Port open?> -Yes-> [Grab it]    decision, labelled connection, process
 *   [Grab it] -> {Log an alert}      alert
 *   # a comment                      ignored
 *
 * Brackets: [process]  <decision>  (start or end)  {alert}. A bare word is a process.
 * Connections: A -> B, or A -label-> B. A chain like A -> B -> C makes two connections.
 * The same label always means the same node.
 */

export interface FlowTextError { line: number; message: string }
export type FlowTextResult = { ok: true; block: FlowchartBlock } | { ok: false; errors: FlowTextError[] };

export const MAX_NODES = 40;
export const MAX_EDGES = 80;

/** Node kinds the text can name. "terminal" is (…): it becomes start or end from its connections. */
type Named = FlowNodeKind | "terminal";

const BRACKETS: Array<{ open: string; close: string; kind: Named }> = [
  { open: "[", close: "]", kind: "process" },
  { open: "<", close: ">", kind: "decision" },
  { open: "(", close: ")", kind: "terminal" },
  { open: "{", close: "}", kind: "alert" },
];

/** Read one node token. Returns null when the token is empty or a bracket is never closed. */
function readNode(raw: string): { label: string; kind?: Named; bracket: boolean } | { error: string } | null {
  const t = raw.trim();
  if (!t) return null;
  for (const b of BRACKETS) {
    if (t.startsWith(b.open)) {
      if (!t.endsWith(b.close)) return { error: `Missing "${b.close}" after "${t}"` };
      const label = t.slice(1, -1).trim();
      return label ? { label, kind: b.kind, bracket: true } : { error: `Empty label in "${t}"` };
    }
  }
  return { label: t, bracket: false };
}

/** Parse flowchart text. `prev` keeps ids and dragged positions for nodes whose label is unchanged. */
export function parseFlowText(text: string, prev?: FlowchartBlock): FlowTextResult {
  const errors: FlowTextError[] = [];
  const nodes = new Map<string, { kind: Named; bracketed: boolean }>();
  const order: string[] = [];
  const edges: Array<{ from: string; to: string; label: string }> = [];

  const declare = (label: string, kind: Named | undefined) => {
    const found = nodes.get(label);
    if (!found) {
      nodes.set(label, { kind: kind ?? "process", bracketed: kind !== undefined });
      order.push(label);
    } else if (kind !== undefined) {
      found.kind = kind;
      found.bracketed = true;
    }
  };

  text.split("\n").forEach((raw, index) => {
    const line = index + 1;
    const s = raw.trim();
    if (!s || s.startsWith("#")) return;

    // Split on arrows. "->" is a plain connection; "-label->" carries a label.
    const parts: string[] = [];
    const labels: string[] = [];
    let last = 0;
    for (const m of s.matchAll(/-([^\->\n]*)->|->/g)) {
      parts.push(s.slice(last, m.index));
      labels.push((m[1] ?? "").trim());
      last = (m.index ?? 0) + m[0].length;
    }
    parts.push(s.slice(last));

    const read = parts.map((p) => readNode(p));
    const bad = read.find((r): r is { error: string } => r !== null && "error" in r);
    if (bad) {
      errors.push({ line, message: bad.error });
      return;
    }
    if (read.some((r) => r === null)) {
      errors.push({ line, message: "Empty node before or after an arrow" });
      return;
    }
    const named = read as Array<{ label: string; kind?: Named; bracket: boolean }>;
    named.forEach((n) => declare(n.label, n.kind));
    for (let k = 0; k < labels.length; k++) {
      edges.push({ from: named[k].label, to: named[k + 1].label, label: labels[k] });
    }
  });

  if (errors.length) return { ok: false, errors };
  if (order.length === 0) return { ok: false, errors: [{ line: 1, message: "No nodes yet. Try: (Start) -> [Step] -> (End)" }] };
  if (order.length > MAX_NODES) return { ok: false, errors: [{ line: 1, message: `Too many nodes: ${order.length} (max ${MAX_NODES})` }] };
  if (edges.length > MAX_EDGES) return { ok: false, errors: [{ line: 1, message: `Too many connections: ${edges.length} (max ${MAX_EDGES})` }] };

  const incoming = new Map<string, number>();
  for (const e of edges) incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);

  const prevByLabel = new Map((prev?.nodes ?? []).map((n) => [n.label, n] as const));
  const outNodes = order.map((label) => {
    const n = nodes.get(label)!;
    const kind: FlowNodeKind = n.kind === "terminal" ? ((incoming.get(label) ?? 0) > 0 ? "end" : "start") : n.kind;
    const old = prevByLabel.get(label);
    return {
      id: old?.id ?? newId("n"),
      kind,
      label,
      ...(old?.x !== undefined && old?.y !== undefined ? { x: old.x, y: old.y } : {}),
    };
  });
  const idOf = new Map(outNodes.map((n) => [n.label, n.id] as const));

  return {
    ok: true,
    block: {
      id: prev?.id ?? newId("flow"),
      type: "flowchart",
      nodes: outNodes.map(({ id, kind, label, ...pos }) => ({ id, kind, label, ...pos })),
      edges: edges.map((e) => ({ id: newId("e"), from: idOf.get(e.from)!, to: idOf.get(e.to)!, label: e.label })),
      style: prev?.style ?? { accent: "#38bdf8", fontSize: 11 },
    },
  };
}

/** Write a flowchart back as text, so switching from fields to text shows the current diagram. */
export function flowToText(b: FlowchartBlock): string {
  const byId = new Map(b.nodes.map((n) => [n.id, n] as const));
  const show = (id: string): string => {
    const n = byId.get(id);
    if (!n) return "";
    switch (n.kind) {
      case "process": return `[${n.label}]`;
      case "decision": return `<${n.label}>`;
      case "start":
      case "end": return `(${n.label})`;
      case "alert": return `{${n.label}}`;
    }
  };
  const lines: string[] = [];
  const touched = new Set<string>();
  for (const e of b.edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) continue;
    lines.push(`${show(e.from)} ${e.label ? `-${e.label}->` : "->"} ${show(e.to)}`);
    touched.add(e.from);
    touched.add(e.to);
  }
  for (const n of b.nodes) if (!touched.has(n.id)) lines.push(show(n.id));
  return lines.join("\n");
}

/** A short example the editor can show when the text is empty. */
export const FLOW_TEXT_EXAMPLE = `(Start) -> <Port open?>
<Port open?> -Yes-> [Grab banner]
<Port open?> -No-> {Log closed port}
[Grab banner] -> (End)
{Log closed port} -> (End)`;
