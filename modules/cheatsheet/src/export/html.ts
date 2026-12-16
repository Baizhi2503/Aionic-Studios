import type { Cheatsheet, Container, Page, Leaf, TextBlock, CodeBlock, TableBlock, CalloutBlock, StepsBlock, FlowchartBlock } from "../schema/cheatsheet";
import { layoutFlow, shapeCss } from "../lib/flow";
import { PAGE_SIZES, pageVars, varsToStyle } from "../lib/theme";
import { paperStyle } from "../lib/paper";
import { expandLabel } from "../lib/header";

/** Escape every character that could break out of text or attribute context. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderText(b: TextBlock, sheet: Cheatsheet): string {
  void sheet;
  const s = b.style;
  const head = b.role === "heading";
  const css = [
    `color:${head && s.color === "#e5e7eb" ? "var(--heading-color)" : s.color}`,
    `background:${s.backgroundColor}`,
    `font-size:calc(${s.fontSize}px * var(--text-scale))`,
    `font-weight:${s.fontWeight}`,
    `font-family:${head ? "var(--title-font)" : "var(--text-font)"}`,
    `line-height:var(--line-height)`,
    head ? "text-transform:var(--title-transform);text-decoration:var(--title-decoration)" : "",
    `text-align:${b.role === "paragraph" ? "var(--para-align)" : s.align}`,
  ].filter(Boolean).join(";");
  if (b.role === "list") {
    const items = b.content.split("\n").filter((l) => l.trim()).map((l) => `<li>${escapeHtml(l)}</li>`).join("");
    return `<ul style="${css};padding-left:18px;margin:0 0 calc(6px * var(--space))">${items}</ul>`;
  }
  const tag = head ? "h3" : "p";
  return `<${tag} style="${css};margin:0 0 calc(6px * var(--space))">${escapeHtml(b.content)}</${tag}>`;
}

function renderCode(b: CodeBlock): string {
  const lines = b.content.split("\n");
  const body = b.style.showLineNumbers
    ? lines.map((l, i) => `<span class="ln">${i + 1}</span>${escapeHtml(l)}`).join("\n")
    : escapeHtml(b.content);
  return `<pre class="code" data-lang="${escapeHtml(b.language)}" style="font-size:calc(${b.style.fontSize}px * var(--text-scale))">${body}</pre>`;
}

function renderTable(b: TableBlock): string {
  const s = b.style;
  const head = b.headers
    .map((h) => `<th style="background:${s.headerBg};color:${s.headerColor};border:1px solid ${s.borderColor};padding:3px 6px;text-align:left">${escapeHtml(h)}</th>`)
    .join("");
  const rows = b.rows
    .map((r, ri) => `<tr style="background:${ri % 2 ? s.stripeBg : "transparent"}">${r.map((c) => `<td style="border:1px solid ${s.borderColor};padding:3px 6px">${escapeHtml(c)}</td>`).join("")}</tr>`)
    .join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:calc(${s.fontSize}px * var(--text-scale));margin:0 0 calc(6px * var(--space))"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function renderCallout(b: CalloutBlock): string {
  const s = b.style;
  const title = b.title ? `<strong style="display:block;margin-bottom:2px">${escapeHtml(b.title)}</strong>` : "";
  return `<div style="background:${s.background};border:1px solid ${s.borderColor};border-left:4px solid ${s.borderColor};color:${s.textColor};border-radius:6px;padding:6px 8px;margin:0 0 calc(6px * var(--space))">${title}${escapeHtml(b.content)}</div>`;
}

function renderSteps(b: StepsBlock): string {
  const items = b.items.filter((i) => i.trim()).map((i) => `<li style="margin-bottom:2px">${escapeHtml(i)}</li>`).join("");
  return `<ol style="color:${b.style.color};font-size:calc(${b.style.fontSize}px * var(--text-scale));padding-left:22px;margin:0 0 calc(6px * var(--space))">${items}</ol>`;
}

/** Flowchart as inline SVG. Labels are escaped; the SVG has no scripts or external references. */
function renderFlow(b: FlowchartBlock): string {
  const L = layoutFlow(b);
  if (L.nodes.length === 0) return "";
  const marker = `arr-${escapeHtml(b.id)}`;
  const edges = L.edges.map((e) =>
    `<path d="${e.d}" marker-end="url(#${marker})" style="fill:none;stroke:var(--text-color);stroke-width:1.4" />` +
    (e.label ? `<text x="${e.lx}" y="${e.ly}" style="fill:var(--highlight);font-size:11px">${escapeHtml(e.label)}</text>` : ""),
  ).join("");
  const nodes = L.nodes.map((n) => {
    const x = n.x - n.w / 2;
    const y = n.y - n.h / 2;
    const shape = n.kind === "decision"
      ? `<polygon points="${n.x},${y} ${n.x + n.w / 2},${n.y} ${n.x},${y + n.h} ${x},${n.y}" style="${shapeCss(n.kind)}" />`
      : `<rect x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="${n.kind === "start" || n.kind === "end" ? n.h / 2 : 6}" style="${shapeCss(n.kind)}" />`;
    return `${shape}<text x="${n.x}" y="${n.y}" text-anchor="middle" dominant-baseline="middle" style="fill:var(--text-color);font-size:${b.style.fontSize}px">${escapeHtml(n.label)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${L.width} ${L.height}" width="100%" role="img" aria-label="Flowchart" style="display:block;max-width:${L.width}px;margin:0 0 calc(6px * var(--space))"><defs><marker id="${marker}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--text-color)" /></marker></defs>${edges}${nodes}</svg>`;
}

function renderLeaf(b: Leaf, sheet: Cheatsheet): string {
  switch (b.type) {
    case "text": return renderText(b, sheet);
    case "code": return renderCode(b);
    case "table": return renderTable(b);
    case "callout": return renderCallout(b);
    case "steps": return renderSteps(b);
    case "flowchart": return renderFlow(b);
  }
}

function renderContainer(c: Container, sheet: Cheatsheet): string {
  const s = c.style;
  const glow = s.glowColor ? `box-shadow:0 0 12px ${s.glowColor}55;` : "";
  const kids = c.children.map((k) => (k.type === "container" ? renderContainer(k, sheet) : renderLeaf(k, sheet))).join("\n");
  return `<div class="card" style="background:${s.background};border:1px solid ${s.borderColor};border-radius:${s.borderRadius}px;padding:${s.padding}px;margin-bottom:calc(10px * var(--space));${glow}">${kids}</div>`;
}

/** Page size in CSS px for one page's settings. */
function pageDims(st: Page["settings"]): [number, number] {
  const [w, h] = PAGE_SIZES[st.size];
  return st.orientation === "landscape" ? [h, w] : [w, h];
}

/** Named CSS page, so the print pass gives each sheet its own paper size. */
function pageName(st: Page["settings"]): string {
  return `pg-${st.size}-${st.orientation}`;
}

function renderPage(sheet: Cheatsheet, p: Page, index: number): string {
  const st = p.settings;
  const [pw, ph] = pageDims(st);
  const margin = st.margins;
  const columns: string[] = [];
  for (let col = 1; col <= st.columns; col++) {
    const items = p.blocks.filter((b) => b.column === col).sort((a, b) => a.order - b.order);
    const divider = st.showColumnDividers && col > 1 ? "border-left:1px solid #30363d;padding-left:" + Math.round(st.columnGap / 2) + "px;" : "";
    columns.push(`<section class="col" style="${divider}">${items.map((c) => renderContainer(c, sheet)).join("\n")}</section>`);
  }
  const tex = st.texture;
  const vars = varsToStyle({ ...pageVars(sheet, p), "--tint": tex.tint, "--tex-opacity": String(tex.opacity) });
  const pageNumber = st.pageNumbers ? `<div class="pnum">${index + 1}</div>` : "";
  return `<article class="page" id="${escapeHtml(p.id)}" data-index="${index + 1}" style="${vars};width:${pw}px;${st.overflow === "fixed" ? `height:${ph}px;overflow:hidden` : `min-height:${ph}px`};page:${pageName(st)};padding:${margin}px;background-color:${st.background};background-image:${paperStyle(st.paper).backgroundImage};background-size:${paperStyle(st.paper).backgroundSize}">
${headerHtml(sheet, index + 1)}
<div class="grid" style="grid-template-columns:repeat(${st.columns},1fr);gap:${st.columnGap}px">${columns.join("")}</div>
${pageNumber}
</article>`;
}

function headerHtml(sheet: Cheatsheet, n: number): string {
  const h = sheet.header;
  if (!h.show) return "";
  const t = sheet.themeDefaults;
  const label = h.label ? escapeHtml(expandLabel(h.label, h.firstNumber + n - 1)) : "";
  const title = escapeHtml(h.title);
  const intro = h.intro ? `<p style="margin:6px 0 0;font-size:12px;color:#8a94a8">${escapeHtml(h.intro)}</p>` : "";
  const titleCss = "margin:0 0 4px;font-family:var(--title-font);color:var(--heading-color);font-size:calc(34px * var(--text-scale));line-height:1.12;text-transform:var(--title-transform);text-decoration:var(--title-decoration)";
  const pillCss = t.labelStyle === "filled"
    ? "background:var(--accent);color:var(--label-ink,#fff);border:1px solid transparent;border-radius:999px"
    : t.labelStyle === "banner"
      ? "background:var(--accent);color:var(--label-ink,#111);display:block;text-align:center;font-weight:700;border-radius:4px;padding:8px 14px"
      : "border:1px solid var(--accent);color:var(--accent);border-radius:999px";
  switch (t.headerLayout) {
    case "rule":
      return `<header style="margin-bottom:calc(16px * var(--space));text-align:left;border-bottom:3px solid var(--accent);padding-bottom:10px">${label ? `<div style="font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--accent);margin-bottom:6px">${label}</div>` : ""}<h1 style="${titleCss}">${title}</h1>${intro}</header>`;
    case "frame":
      return `<header style="margin-bottom:calc(16px * var(--space));text-align:center">${label ? `<div style="font-size:12px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:var(--accent);margin-bottom:8px">${label}</div>` : ""}<div style="border:2px solid var(--accent);outline:1px solid var(--accent);outline-offset:4px;padding:14px 18px"><h1 style="${titleCss};text-align:center;margin:0">${title}</h1></div>${intro}</header>`;
    case "stripe":
      return `<header style="margin:-4px -4px calc(16px * var(--space));padding:14px 16px;border-radius:4px;background:var(--accent);color:var(--label-ink,#0b0f14)">${label ? `<div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:6px">${label}</div>` : ""}<h1 style="${titleCss};color:inherit;margin:0">${title}</h1>${h.intro ? `<p style="margin:6px 0 0;font-size:12px;opacity:.85">${escapeHtml(h.intro)}</p>` : ""}</header>`;
    case "minimal":
      return `<header style="margin-bottom:calc(16px * var(--space));text-align:var(--title-align)">${label ? `<div style="font-size:12px;color:#8a94a8;margin-bottom:4px;letter-spacing:.6px">${label}</div>` : ""}<h1 style="${titleCss};font-size:calc(40px * var(--text-scale));font-weight:800">${title}</h1>${intro}</header>`;
    default:
      return `<header style="margin-bottom:calc(16px * var(--space));text-align:var(--title-align)">${label ? `<span style="display:${t.labelStyle === "banner" ? "block" : "inline-block"};${pillCss};padding:5px 16px;font-size:14px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;margin-bottom:10px">${label}</span>` : ""}<h1 style="${titleCss};text-align:center;margin:0">${title}</h1>${intro}</header>`;
  }
}

/** Build a self-contained HTML document with a strict CSP and no scripts. */
export function buildStandaloneHtml(sheet: Cheatsheet): string {
  const t = sheet.themeDefaults;
  const pages = sheet.pages.map((p, i) => renderPage(sheet, p, i)).join("\n");
  const rules = new Map(sheet.pages.map((p) => {
    const [pw, ph] = pageDims(p.settings);
    return [pageName(p.settings), `@page ${pageName(p.settings)} { size: ${pw}px ${ph}px; margin: 0; }`] as const;
  }));
  const pageRules = [...rules.values()].join("\n  ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(sheet.meta.title)}</title>
<style>
  body { margin:0; background:#111; font-family:${escapeHtml(t.fontFamily)}, system-ui, sans-serif; color:#e5e7eb; }
  .page { margin:24px auto; box-sizing:border-box; position:relative; overflow:hidden; color:var(--text-color); }
  .grid { display:grid; }
  .col { min-width:0; }
  .card { break-inside:avoid; }
  .card ul { margin:0 0 6px; padding-left:18px; }
  .code { background:#0b0f14; color:#e6edf3; padding:8px 10px; border-radius:6px; font-family:var(--code-font); white-space:pre-wrap; margin:0 0 calc(6px * var(--space)); }
  .ln { display:inline-block; width:2em; color:#6b7280; user-select:none; }
  .pnum { position:absolute; right:24px; bottom:12px; font-size:11px; color:#6b7280; }
  @page { margin:0; }
  ${pageRules}
  @media print {
    body { background:none; } .doc-head { display:none; }
    .page { margin:0; break-after:page; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
    .page:last-of-type { break-after:auto; }
    h1, h3 { break-after:avoid; }
  }
</style>
</head>
<body>
<header class="doc-head" style="max-width:816px;margin:16px auto 0;color:${t.accentColor}">
  <strong>${escapeHtml(sheet.meta.code)}</strong> ${escapeHtml(sheet.meta.category)} · ${escapeHtml(sheet.meta.author)}
</header>
${pages}
</body>
</html>
`;
}
