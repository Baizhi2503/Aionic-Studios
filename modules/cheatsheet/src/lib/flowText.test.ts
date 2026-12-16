import { describe, it, expect } from "vitest";
import { parseFlowText, flowToText, FLOW_TEXT_EXAMPLE } from "./flowText";
import type { FlowchartBlock } from "../schema/cheatsheet";

const SIMPLE = `(Start) -> [Scan ports]
[Scan ports] -> <Web open?>
<Web open?> -Yes-> [Run crawler]
<Web open?> -No-> {Log closed}
[Run crawler] -> (End)
{Log closed} -> (End)`;

/** A deeper triage flow: branches, a loop back to recon, and several endings. */
const COMPLEX = `# Web app triage
(Start) -> [Recon: map hosts and ports]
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

function ok(text: string, prev?: FlowchartBlock): FlowchartBlock {
  const r = parseFlowText(text, prev);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.block;
}

describe("flowchart text: simple query", () => {
  it("builds the nodes and connections", () => {
    const b = ok(SIMPLE);
    expect(b.nodes).toHaveLength(6);
    expect(b.edges).toHaveLength(6);
  });

  it("gives each bracket the right kind, and start and end from their connections", () => {
    const b = ok(SIMPLE);
    const kind = (label: string) => b.nodes.find((n) => n.label === label)?.kind;
    expect(kind("Start")).toBe("start");
    expect(kind("End")).toBe("end");
    expect(kind("Web open?")).toBe("decision");
    expect(kind("Log closed")).toBe("alert");
    expect(kind("Scan ports")).toBe("process");
  });

  it("keeps the label on labelled connections", () => {
    const b = ok(SIMPLE);
    const labels = b.edges.map((e) => e.label).filter(Boolean).sort();
    expect(labels).toEqual(["No", "Yes"]);
  });
});

describe("flowchart text: complex query", () => {
  it("parses a chain of several connections on one line", () => {
    const b = ok(COMPLEX);
    expect(b.nodes).toHaveLength(17);
    // "A -> B -> C" makes two connections, so the parser must not drop the middle node.
    const find = (label: string) => b.nodes.find((n) => n.label === label);
    expect(find("Check other services")).toBeDefined();
    expect(b.edges.some((e) => e.from === find("Check other services")?.id)).toBe(true);
  });

  it("keeps the colon inside a label", () => {
    expect(ok(COMPLEX).nodes.some((n) => n.label === "Recon: map hosts and ports")).toBe(true);
  });

  it("gives the same label one node, even when it appears on many lines", () => {
    const b = ok(COMPLEX);
    const writeFinding = b.nodes.filter((n) => n.label === "Write finding");
    expect(writeFinding).toHaveLength(1);
    expect(b.edges.filter((e) => e.to === writeFinding[0].id).length).toBeGreaterThanOrEqual(4);
  });
});

describe("flowchart text: errors and limits", () => {
  it("reports the line of an unclosed bracket", () => {
    const r = parseFlowText("(Start) -> [Scan\n[Scan] -> (End)");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0].line).toBe(1);
  });

  it("refuses empty text", () => {
    expect(parseFlowText("   \n# only a comment").ok).toBe(false);
  });

  it("refuses more than 40 nodes", () => {
    const text = Array.from({ length: 41 }, (_, i) => `[Step ${i}]`).join("\n");
    expect(parseFlowText(text).ok).toBe(false);
  });

  it("parses the built-in example", () => {
    expect(ok(FLOW_TEXT_EXAMPLE).edges.length).toBeGreaterThan(0);
  });
});

describe("flowchart text: editing keeps the diagram", () => {
  it("keeps ids and dragged positions for nodes whose label stays the same", () => {
    const first = ok(SIMPLE);
    const moved: FlowchartBlock = {
      ...first,
      nodes: first.nodes.map((n) => (n.label === "Run crawler" ? { ...n, x: 200, y: 90 } : n)),
    };
    const again = ok(SIMPLE + "\n[Run crawler] -> [Save output]", moved);
    const crawler = again.nodes.find((n) => n.label === "Run crawler");
    expect(crawler?.id).toBe(first.nodes.find((n) => n.label === "Run crawler")?.id);
    expect(crawler?.x).toBe(200);
    expect(crawler?.y).toBe(90);
  });

  it("writes a diagram back to text that reads the same", () => {
    const b = ok(SIMPLE);
    const reparsed = ok(flowToText(b));
    expect(reparsed.nodes.map((n) => n.label).sort()).toEqual(b.nodes.map((n) => n.label).sort());
    expect(reparsed.edges).toHaveLength(b.edges.length);
  });
});
