import type { ReactNode } from "react";
import type { Store } from "../lib/store";
import * as edit from "../commands/edit";
import { FONTS } from "../lib/theme";
import { THEMES } from "../lib/themes";
import { PAPERS } from "../lib/paper";
import type { Cheatsheet, Page } from "../schema/cheatsheet";

interface Props {
  sheet: Cheatsheet;
  page: Page;
  store: Store;
}

const field = { display: "grid", gap: 6, marginBottom: 14 } as const;
const label = { fontSize: 12, color: "var(--muted)" } as const;
const select = { background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--border)", borderRadius: 7, padding: "6px 8px" } as const;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 20 }}>
      <div className="ed-section-title">{title}</div>
      {children}
    </section>
  );
}

function Segment<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange(v: T): void }) {
  return (
    <div style={{ display: "flex", background: "var(--panel-2)", border: "1px solid var(--border)", borderRadius: 8, padding: 3, gap: 3 }}>
      {options.map((o) => (
        <button key={String(o.v)} className="ed-pill" style={{ flex: 1, borderRadius: 6, border: 0,
          background: o.v === value ? "var(--panel-3)" : "transparent", color: o.v === value ? "var(--text)" : "var(--muted)" }}
          aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  );
}

function Check({ label: text, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{text}
    </label>
  );
}

function Slider({ value, min, max, step, format, onChange }: { value: number; min: number; max: number; step: number; format: string; onChange(v: number): void }) {
  return (
    <div style={field}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={label}>{format}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Design controls: theme colours, typography, layout, and page setup. Every change is undoable. */
export function Design({ sheet, page, store }: Props) {
  const t = sheet.themeDefaults;
  const s = page.settings;
  const theme = (patch: Partial<Cheatsheet["themeDefaults"]>, name: string) =>
    store.dispatch(edit.transformCommand(name, (d) => ({ ...d, themeDefaults: { ...d.themeDefaults, ...patch } })), `design:${name}`);
  const pageSet = (patch: Partial<Page["settings"]>, name: string) =>
    store.dispatch(edit.transformCommand(name, (d) => ({ ...d, pages: d.pages.map((p) => (p.id === page.id ? { ...p, settings: { ...p.settings, ...patch } } : p)) })), `design:${name}:${page.id}`);
  const pageAll = (patch: Partial<Page["settings"]>, name: string) =>
    store.dispatch(edit.transformCommand(name, (d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, settings: { ...p.settings, ...patch } })) })), `design:${name}:all`);

  return (
    <div>
      <Group title="Themes · one click">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8, marginBottom: 14 }}>
          {THEMES.map((t) => (
            <button key={t.id} className="ed-card" style={{ padding: 8, gap: 6 }} title={`Apply ${t.name} to the whole document`}
              onClick={() => store.dispatch(edit.applyThemeCommand(t))}>
              <span style={{ width: "100%", height: 46, borderRadius: 6, background: t.preview.paper, border: "1px solid rgba(255,255,255,0.08)",
                padding: 6, display: "grid", gap: 4, alignContent: "center" }}>
                <i style={{ height: 6, width: "70%", borderRadius: 3, background: t.preview.heading }} />
                <i style={{ height: 4, width: "45%", borderRadius: 3, background: t.preview.accent }} />
              </span>
              <span className="ed-card-label" style={{ fontSize: 12 }}>{t.name}</span>
              <span className="ed-card-hint">{t.tag}</span>
            </button>
          ))}
        </div>
        <div className="ed-section-title" style={{ marginTop: 4 }}>Fine tune</div>
        <div style={field}>
          <span style={label}>Headings</span>
          <input type="color" value={t.headingColor} onChange={(e) => theme({ headingColor: e.target.value }, "Heading colour")} />
        </div>
        <div style={field}>
          <span style={label}>Accent</span>
          <input type="color" value={t.accentColor} onChange={(e) => theme({ accentColor: e.target.value }, "Accent colour")} />
        </div>
        <div style={field}>
          <span style={label}>Highlighter</span>
          <input type="color" value={t.highlightColor} onChange={(e) => theme({ highlightColor: e.target.value }, "Highlight colour")} />
        </div>
        <div style={field}>
          <span style={label}>Text colour (for new blocks)</span>
          <input type="color" value={t.textColor} onChange={(e) => theme({ textColor: e.target.value }, "Text colour")} />
        </div>
        <div style={field}>
          <span style={label}>Paper (this page)</span>
          <input type="color" value={s.background} onChange={(e) => pageSet({ background: e.target.value }, "Paper colour")} />
        </div>
        <button className="ed-btn" style={{ width: "100%", justifyContent: "center" }}
          onClick={() => store.dispatch(edit.applyTextColorToAll(t.textColor))}>
          Apply text colour to all text
        </button>
      </Group>

      <Group title="Typography">
        <div style={field}>
          <span style={label}>Text font</span>
          <select style={select} value={t.fontFamily} onChange={(e) => theme({ fontFamily: e.target.value }, "Text font")}>
            {FONTS.text.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div style={field}>
          <span style={label}>Title font</span>
          <select style={select} value={t.titleFont} onChange={(e) => theme({ titleFont: e.target.value }, "Title font")}>
            {FONTS.text.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div style={field}>
          <span style={label}>Code font</span>
          <select style={select} value={t.monoFontFamily} onChange={(e) => theme({ monoFontFamily: e.target.value }, "Code font")}>
            {FONTS.code.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <Slider value={t.textScale} min={0.7} max={1.4} step={0.05} format={`Text size · ${Math.round(t.textScale * 100)}%`} onChange={(v) => theme({ textScale: v }, "Text size")} />
        <Slider value={t.lineSpacing} min={1} max={2.2} step={0.05} format={`Line spacing · ${t.lineSpacing.toFixed(2)}`} onChange={(v) => theme({ lineSpacing: v }, "Line spacing")} />
        <div style={field}>
          <span style={label}>Paragraph alignment</span>
          <Segment value={t.justified ? "j" : "l"} options={[{ v: "l", l: "Left" }, { v: "j", l: "Justified" }]} onChange={(v) => theme({ justified: v === "j" }, "Alignment")} />
        </div>
        <Check label="Titles in capitals" checked={t.titleCaps} onChange={(v) => theme({ titleCaps: v }, "Title caps")} />
        <Check label="Underline titles" checked={t.titleUnderline} onChange={(v) => theme({ titleUnderline: v }, "Title underline")} />
      </Group>

      <Group title="Layout">
        <div style={field}>
          <span style={label}>Columns</span>
          <Segment value={s.columns} options={[1, 2, 3, 4].map((n) => ({ v: n, l: String(n) }))} onChange={(v) => pageSet({ columns: v }, "Columns")} />
        </div>
        <div style={field}>
          <span style={label}>Spacing</span>
          <Segment value={s.spacing} options={[{ v: "compact", l: "Compact" }, { v: "normal", l: "Normal" }, { v: "airy", l: "Airy" }]} onChange={(v) => pageSet({ spacing: v }, "Spacing")} />
        </div>
        <div style={field}>
          <span style={label}>Box style</span>
          <select style={select} value={s.boxStyle} onChange={(e) => store.dispatch(edit.applyBoxStyleToAll(e.target.value as "glow" | "solid" | "outline"))}>
            <option value="glow">Glow cards</option><option value="solid">Solid cards</option><option value="outline">Outline only</option>
          </select>
          <span style={{ fontSize: 11, color: "var(--faint)" }}>Changing this applies to every box in the document.</span>
        </div>
        <Check label="Column dividers" checked={s.showColumnDividers} onChange={(v) => pageSet({ showColumnDividers: v }, "Column dividers")} />
      </Group>

      <Group title="Page">
        <div style={field}>
          <span style={label}>Size</span>
          <select style={select} value={s.size} onChange={(e) => pageAll({ size: e.target.value as Page["settings"]["size"] }, "Page size")}>
            <option value="letter">US Letter (8.5 × 11 in)</option><option value="a4">A4</option><option value="custom">Custom</option>
          </select>
        </div>
        <div style={field}>
          <span style={label}>Orientation</span>
          <Segment value={s.orientation} options={[{ v: "portrait", l: "Portrait" }, { v: "landscape", l: "Landscape" }]} onChange={(v) => pageSet({ orientation: v }, "Orientation")} />
        </div>
        <div style={field}>
          <span style={label}>Margins</span>
          <Segment value={s.margins} options={[{ v: 12, l: "Narrow" }, { v: 24, l: "Normal" }, { v: 40, l: "Wide" }]} onChange={(v) => pageSet({ margins: v }, "Margins")} />
        </div>
        <div style={field}>
          <span style={label}>Paper</span>
          <select style={select} value={s.paper} onChange={(e) => pageAll({ paper: e.target.value as Page["settings"]["paper"] }, "Paper")}>
            {PAPERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div style={field}>
          <span style={label}>Overflow</span>
          <Segment value={s.overflow} options={[{ v: "grow", l: "Auto-grow" }, { v: "fixed", l: "Fixed page" }]} onChange={(v) => pageSet({ overflow: v }, "Overflow")} />
          <span style={{ fontSize: 11, color: "var(--faint)" }}>
            {s.overflow === "fixed" ? "Fixed pages keep their size. Content past the edge is flagged and clipped." : "The page grows to fit its content."}
          </span>
        </div>
        <Check label="Page numbers" checked={s.pageNumbers} onChange={(v) => pageAll({ pageNumbers: v }, "Page numbers")} />
      </Group>
    </div>
  );
}
