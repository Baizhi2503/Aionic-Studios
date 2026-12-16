import { describe, it, expect } from "vitest";
import { layoutFlow, type FlowLayout, type PlacedNode } from "./flow";
import { parseFlowText } from "./flowText";

const COMPLEX = `(Start) -> [Recon: map hosts and ports]
[Recon: map hosts and ports] -> <HTTP open?>
<HTTP open?> -No-> [Check other services] -> <Anything found?>
<HTTP open?> -Yes-> [Crawl site and content] -> <Login form?>
<Login form?> -Yes-> <Default creds work?>
<Default creds work?> -Yes-> {Report weak credentials} -> [Write finding]
<Default creds work?> -No-> [Test auth flows] -> <Injection found?>
<Login form?> -No-> [Fuzz parameters] -> <Injection found?>
<Injection found?> -Yes-> {Validate and record} -> [Write finding]
<Injection found?> -No-> [Review headers] -> [Write finding]
<Anything found?> -Yes-> [Write finding] -> (End)
<Anything found?> -No-> (End: nothing found)
[Recon: map hosts and ports] -> [Check other services]`;

const SIMPLE = `(Start) -> [Scan ports]
[Scan ports] -> <Web open?>
<Web open?> -Yes-> [Run crawler]
<Web open?> -No-> {Log closed}
[Run crawler] -> (End)
{Log closed} -> (End)`;

/** Points of an SVG path made of M and L commands with absolute coordinates. */
function pathPoints(d: string): Array<[number, number]> {
  return [...d.matchAll(/[ML]\s*(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** A segment crosses a node if it enters the node's box, shrunk so edges touching the box edge do not count. */
function crossings(layout: FlowLayout): Array<{ edge: string; node: string }> {
  const found: Array<{ edge: string; node: string }> = [];
  const inset = 3;
  for (const e of layout.edges) {
    const pts = pathPoints(e.d);
    for (let k = 0; k < pts.length - 1; k++) {
      const [x1, y1] = pts[k];
      const [x2, y2] = pts[k + 1];
      for (const n of layout.nodes) {
        if (segmentHits(x1, y1, x2, y2, n, inset)) found.push({ edge: e.id, node: n.label });
      }
    }
  }
  return found;
}

function segmentHits(x1: number, y1: number, x2: number, y2: number, n: PlacedNode, inset: number): boolean {
  const left = n.x - n.w / 2 + inset;
  const right = n.x + n.w / 2 - inset;
  const top = n.y - n.h / 2 + inset;
  const bottom = n.y + n.h / 2 - inset;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return maxX >= left && minX <= right && maxY >= top && minY <= bottom;
}

function layout(text: string) {
  const r = parseFlowText(text);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return layoutFlow(r.block);
}

/** Text boxes of labels, estimated as the layout does, to check that no label overlaps another label or a node. */
function labelOverlaps(layout: FlowLayout): number {
  const boxes = layout.edges.filter((e) => e.label).map((e) => ({
    x0: e.lx, x1: e.lx + e.label.length * 6.4, y0: e.ly - 12, y1: e.ly + 2,
  }));
  const nodeBoxes = layout.nodes.map((n) => ({ x0: n.x - n.w / 2, x1: n.x + n.w / 2, y0: n.y - n.h / 2, y1: n.y + n.h / 2 }));
  const hit = (a: { x0: number; x1: number; y0: number; y1: number }, b: { x0: number; x1: number; y0: number; y1: number }) =>
    a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  let n = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j])) n++;
    for (const nb of nodeBoxes) if (hit(boxes[i], nb)) n++;
  }
  return n;
}

describe("flowchart layout: labels", () => {
  it("no label overlaps another label or a node in the complex query", () => {
    expect(labelOverlaps(layout(COMPLEX))).toBe(0);
  });
});

describe("flowchart layout: no line through a node", () => {
  it("simple query", () => {
    expect(crossings(layout(SIMPLE))).toEqual([]);
  });

  it("complex query", () => {
    expect(crossings(layout(COMPLEX))).toEqual([]);
  });
});
