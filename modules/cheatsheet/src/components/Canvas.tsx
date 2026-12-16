import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { Container, Page, Leaf, TextBlock, CodeBlock, TableBlock, CalloutBlock, StepsBlock, Cheatsheet } from "../schema/cheatsheet";
import { FlowView } from "./FlowCanvas";
import { PAGE_SIZES, pageVars } from "../lib/theme";
import { paperStyle } from "../lib/paper";
import { PageHeader } from "./PageHeader";

export type Selection = { kind: "page"; pageId: string } | { kind: "block"; id: string };

interface Props {
  sheet: Cheatsheet;
  page: Page;
  selection: Selection;
  onSelect(sel: Selection): void;
  zoom: number;
  pageNumber: number;
}

const ring = (on: boolean): CSSProperties => ({ outline: on ? "2px solid var(--accent)" : "none", outlineOffset: 2, cursor: "pointer" });
type ClickProps = { selected: boolean; onSelect(): void };
const stop = (e: MouseEvent, fn: () => void) => { e.stopPropagation(); fn(); };
const gap = { margin: "0 0 calc(6px * var(--space))" } as const;

function TextView({ b, selected, onSelect }: { b: TextBlock } & ClickProps) {
  const isHeading = b.role === "heading";
  const style: CSSProperties = {
    ...gap,
    color: isHeading && b.style.color === "#e5e7eb" ? "var(--heading-color)" : b.style.color,
    background: b.style.backgroundColor,
    fontSize: `calc(${b.style.fontSize}px * var(--text-scale))`,
    fontWeight: b.style.fontWeight,
    fontFamily: isHeading ? "var(--title-font)" : "var(--text-font)",
    textTransform: isHeading ? "var(--title-transform)" as CSSProperties["textTransform"] : undefined,
    textDecoration: isHeading ? "var(--title-decoration)" : undefined,
    textAlign: b.role === "paragraph" ? "var(--para-align)" as CSSProperties["textAlign"] : b.style.align,
    lineHeight: "var(--line-height)",
    ...ring(selected),
  };
  const click = (e: MouseEvent) => stop(e, onSelect);
  if (b.role === "list") {
    return (
      <ul style={{ ...style, paddingLeft: 18 }} onClick={click}>
        {b.content.split("\n").filter((l) => l.trim()).map((l, i) => <li key={i}>{l}</li>)}
      </ul>
    );
  }
  const Tag = isHeading ? "h3" : "p";
  return <Tag style={style} onClick={click}>{b.content}</Tag>;
}

function CodeView({ b, selected, onSelect }: { b: CodeBlock } & ClickProps) {
  return (
    <pre onClick={(e) => stop(e, onSelect)}
      style={{ ...gap, background: "#0b0f14", color: "#e6edf3", padding: "8px 10px", borderRadius: 6,
        fontSize: `calc(${b.style.fontSize}px * var(--text-scale))`, whiteSpace: "pre-wrap", fontFamily: "var(--code-font)", ...ring(selected) }}>
      {b.style.showLineNumbers
        ? b.content.split("\n").map((l, i) => (
            <div key={i}><span style={{ color: "#6b7280", display: "inline-block", width: "2em", userSelect: "none" }}>{i + 1}</span>{l}</div>
          ))
        : b.content}
    </pre>
  );
}

function TableView({ b, selected, onSelect }: { b: TableBlock } & ClickProps) {
  const s = b.style;
  return (
    <table onClick={(e) => stop(e, onSelect)}
      style={{ ...gap, width: "100%", borderCollapse: "collapse", fontSize: `calc(${s.fontSize}px * var(--text-scale))`, ...ring(selected) }}>
      <thead>
        <tr>{b.headers.map((h, i) => (
          <th key={i} style={{ background: s.headerBg, color: s.headerColor, border: `1px solid ${s.borderColor}`, padding: "3px 6px", textAlign: "left" }}>{h}</th>
        ))}</tr>
      </thead>
      <tbody>
        {b.rows.map((r, ri) => (
          <tr key={ri} style={{ background: ri % 2 ? s.stripeBg : "transparent" }}>
            {r.map((c, ci) => <td key={ci} style={{ border: `1px solid ${s.borderColor}`, padding: "3px 6px" }}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CalloutView({ b, selected, onSelect }: { b: CalloutBlock } & ClickProps) {
  return (
    <div onClick={(e) => stop(e, onSelect)}
      style={{ ...gap, background: b.style.background, border: `1px solid ${b.style.borderColor}`, borderLeft: `4px solid ${b.style.borderColor}`,
        color: b.style.textColor, borderRadius: 6, padding: "6px 8px", ...ring(selected) }}>
      {b.title && <strong style={{ display: "block", marginBottom: 2 }}>{b.title}</strong>}
      {b.content}
    </div>
  );
}

function StepsView({ b, selected, onSelect }: { b: StepsBlock } & ClickProps) {
  return (
    <ol onClick={(e) => stop(e, onSelect)}
      style={{ ...gap, color: b.style.color, fontSize: `calc(${b.style.fontSize}px * var(--text-scale))`, paddingLeft: 22, ...ring(selected) }}>
      {b.items.filter((i) => i.trim()).map((item, i) => <li key={i} style={{ marginBottom: 2 }}>{item}</li>)}
    </ol>
  );
}

function LeafView({ leaf, selected, onSelect }: { leaf: Leaf; selected: boolean; onSelect(): void }) {
  const props = { selected, onSelect };
  switch (leaf.type) {
    case "text": return <TextView b={leaf} {...props} />;
    case "code": return <CodeView b={leaf} {...props} />;
    case "table": return <TableView b={leaf} {...props} />;
    case "callout": return <CalloutView b={leaf} {...props} />;
    case "steps": return <StepsView b={leaf} {...props} />;
    case "flowchart": return <FlowView b={leaf} {...props} />;
  }
}

function ContainerView({ c, selection, onSelect }: { c: Container; selection: Selection; onSelect(sel: Selection): void }) {
  const s = c.style;
  const selected = selection.kind === "block" && selection.id === c.id;
  return (
    <div onClick={(e) => stop(e, () => onSelect({ kind: "block", id: c.id }))}
      style={{ background: s.background, border: `1px solid ${s.borderColor}`, borderRadius: s.borderRadius, padding: s.padding,
        marginBottom: "calc(10px * var(--space))", boxShadow: s.glowColor ? `0 0 12px ${s.glowColor}55` : undefined, ...ring(selected) }}>
      {c.children.map((k) =>
        k.type === "container" ? (
          <ContainerView key={k.id} c={k} selection={selection} onSelect={onSelect} />
        ) : (
          <LeafView key={k.id} leaf={k}
            selected={selection.kind === "block" && selection.id === k.id}
            onSelect={() => onSelect({ kind: "block", id: k.id })} />
        ),
      )}
    </div>
  );
}

/** One page: CSS grid of columns, themed by CSS variables, with optional dividers and page number. */
export function Canvas({ sheet, page, selection, onSelect, zoom, pageNumber }: Props) {
  const st = page.settings;
  const [w, h] = PAGE_SIZES[st.size];
  const [pw, ph] = st.orientation === "landscape" ? [h, w] : [w, h];
  const vars = pageVars(sheet, page) as CSSProperties;
  const sheetRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<number>(ph);
  const fixed = st.overflow === "fixed";
  // Unscaled content height. scrollHeight still counts content hidden by overflow, so fixed pages can report the overflow.
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (el && el.scrollHeight !== measured) setMeasured(el.scrollHeight);
  });
  const shownH = fixed ? ph : Math.max(ph, measured);
  const over = fixed ? Math.max(0, measured - ph) : 0;
  return (
    <div style={{ width: pw * zoom, height: shownH * zoom, margin: "24px auto" }}>
      <div ref={sheetRef} className="ed-sheet" onClick={() => onSelect({ kind: "page", pageId: page.id })}
        style={{ ...vars, width: pw, height: fixed ? ph : undefined, minHeight: ph, padding: st.margins, boxSizing: "border-box",
          background: st.background, ...paperStyle(st.paper), color: "var(--text-color)", overflow: "hidden", position: "relative",
          transform: `scale(${zoom})`, transformOrigin: "top left",
          outline: selection.kind === "page" ? "2px solid var(--accent)" : "none", cursor: "default" }}>
        {sheet.header.show && <PageHeader header={sheet.header} pageNumber={pageNumber} theme={sheet.themeDefaults} />}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${st.columns}, 1fr)`, gap: st.columnGap }}>
          {Array.from({ length: st.columns }, (_, i) => i + 1).map((col) => (
            <section key={col} style={{ minWidth: 0, borderLeft: st.showColumnDividers && col > 1 ? "1px solid #30363d" : undefined, paddingLeft: st.showColumnDividers && col > 1 ? st.columnGap / 2 : 0 }}>
              {page.blocks
                .filter((b) => b.column === col)
                .sort((a, b) => a.order - b.order)
                .map((c) => <ContainerView key={c.id} c={c} selection={selection} onSelect={onSelect} />)}
            </section>
          ))}
        </div>
        {over > 0 && (
          <div role="status" style={{ position: "absolute", top: 8, right: 8, zIndex: 2, fontSize: 11, fontWeight: 600, color: "#fff", background: "#dc2626", padding: "3px 8px", borderRadius: 999 }}>
            Overflows by {over}px · trim content or use Auto-grow
          </div>
        )}
        {st.pageNumbers && (
          <div style={{ position: "absolute", right: st.margins, bottom: st.margins / 2, fontSize: 11, color: "#6b7280" }}>{pageNumber}</div>
        )}
      </div>
    </div>
  );
}
