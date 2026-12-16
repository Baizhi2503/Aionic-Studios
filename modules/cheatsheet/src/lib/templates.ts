import { emptyCheatsheet, type Cheatsheet, type CalloutBlock, type CodeBlock, type Container, type Leaf, type Page } from "../schema/cheatsheet";
import { newId } from "./ids";
import { THEMES, type ThemePreset } from "./themes";

/** Block content in a compact form. buildTemplate turns each item into a real block. */
type Item =
  | { t: "h"; text: string }
  | { t: "p"; text: string }
  | { t: "list"; lines: string[] }
  | { t: "code"; lang: CodeBlock["language"]; text: string }
  | { t: "table"; headers: string[]; rows: string[][] }
  | { t: "callout"; variant: CalloutBlock["variant"]; title: string; text: string }
  | { t: "steps"; items: string[] };

interface BoxSpec { column: number; items: Item[] }
interface PageSpec { columns: 1 | 2 | 3 | 4; boxes: BoxSpec[] }

export interface TemplateDef {
  id: string;
  name: string;
  tag: string;
  /** Theme preset to start from. */
  base: string;
  /** Dark looks get dark table colours. */
  dark: boolean;
  meta: { code: string; category: string };
  header: { label: string; title: string; intro: string };
  theme?: Partial<Cheatsheet["themeDefaults"]>;
  page?: Partial<Page["settings"]>;
  box?: Partial<ThemePreset["box"]>;
  pages: PageSpec[];
}

const CALLOUT: Record<CalloutBlock["variant"], CalloutBlock["style"]> = {
  info: { background: "#0c2a3f", borderColor: "#38bdf8", textColor: "#e0f2fe" },
  tip: { background: "#0f2e1f", borderColor: "#22c55e", textColor: "#dcfce7" },
  warning: { background: "#2b1d12", borderColor: "#f59e0b", textColor: "#fef3c7" },
  danger: { background: "#2d1215", borderColor: "#ef4444", textColor: "#fee2e2" },
};

interface Ink { text: string; accent: string; dark: boolean }

function toLeaf(item: Item, ink: Ink): Leaf {
  const body = { backgroundColor: "transparent", fontSize: 12, fontWeight: 400, align: "left" as const };
  switch (item.t) {
    case "h":
      // #e5e7eb lets the theme's heading colour apply to headings.
      return { id: newId("txt"), type: "text", role: "heading", content: item.text,
        style: { color: "#e5e7eb", backgroundColor: "transparent", fontSize: 14, fontWeight: 700, align: "left" } };
    case "p":
      return { id: newId("txt"), type: "text", role: "paragraph", content: item.text, style: { ...body, color: ink.text } };
    case "list":
      return { id: newId("txt"), type: "text", role: "list", content: item.lines.join("\n"), style: { ...body, color: ink.text } };
    case "code":
      return { id: newId("code"), type: "code", language: item.lang, content: item.text,
        style: { theme: "tokyo-night", fontSize: 11, showLineNumbers: false } };
    case "table":
      return { id: newId("tbl"), type: "table", headers: item.headers, rows: item.rows,
        style: ink.dark
          ? { headerBg: "#1f2937", headerColor: ink.accent, stripeBg: "#111827", borderColor: "#374151", fontSize: 11 }
          : { headerBg: "#e2e8f0", headerColor: "#0f172a", stripeBg: "#f1f5f9", borderColor: "#cbd5e1", fontSize: 11 } };
    case "callout":
      return { id: newId("call"), type: "callout", variant: item.variant, title: item.title, content: item.text, style: { ...CALLOUT[item.variant] } };
    case "steps":
      return { id: newId("steps"), type: "steps", items: item.items, style: { color: ink.text, fontSize: 12 } };
  }
}

/** Turn a template definition into a complete, schema-valid cheatsheet with fresh ids. */
export function buildTemplate(def: TemplateDef): Cheatsheet {
  const base = THEMES.find((t) => t.id === def.base) ?? THEMES[0];
  const empty = emptyCheatsheet(def.header.title);
  const themeDefaults = { ...empty.themeDefaults, ...base.theme, ...def.theme };
  const box = { ...base.box, ...def.box };
  const ink: Ink = { text: themeDefaults.textColor, accent: themeDefaults.accentColor, dark: def.dark };
  const settings: Page["settings"] = { ...empty.pages[0].settings, ...base.page, overflow: "grow", ...def.page };
  return {
    schemaVersion: empty.schemaVersion,
    autoFlow: true,
    meta: { title: def.header.title, code: def.meta.code, category: def.meta.category, author: "", updatedAt: new Date().toISOString() },
    themeDefaults,
    header: { ...empty.header, label: def.header.label, title: def.header.title, intro: def.header.intro },
    pages: def.pages.map((spec) => {
      const next = new Map<number, number>();
      const blocks: Container[] = spec.boxes.map((b) => {
        const order = next.get(b.column) ?? 0;
        next.set(b.column, order + 1);
        return {
          id: newId("ctr"), type: "container", column: b.column, order,
          style: { variant: "glow-card", background: box.background, borderColor: box.borderColor, glowColor: box.glowColor,
            borderRadius: box.radius ?? 8, padding: 12 },
          children: b.items.map((it) => toLeaf(it, ink)),
        };
      });
      return { id: newId("page"), settings: { ...settings, columns: spec.columns }, blocks };
    }),
  };
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: "offensive-tool",
    name: "Offensive Tool Reference",
    tag: "Navy · scan workflow · 2 pages",
    base: "midnight",
    dark: true,
    meta: { code: "TOOL-1", category: "NETWORKING (TOOLS)" },
    header: { label: "(PT-1) PENETRATION TESTING - PAGE {n}", title: "Nmap Quick Reference", intro: "Authorised targets only." },
    pages: [
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "01. Host discovery" },
            { t: "p", text: "Find live hosts before you scan ports." },
            { t: "code", lang: "bash", text: "sudo nmap -sn 192.168.1.0/24" },
            { t: "table", headers: ["Flag", "Mechanism"], rows: [["-sn", "Ping scan, no port scan"], ["-Pn", "Treat hosts as online"], ["-PR", "ARP ping on the local LAN"]] },
          ] },
          { column: 2, items: [
            { t: "h", text: "02. Port scanning" },
            { t: "code", lang: "bash", text: "sudo nmap -sS -p- --min-rate 2000 10.10.10.5" },
            { t: "list", lines: ["-sS  SYN (stealth) scan", "-sT  TCP connect (no root)", "-sU  UDP scan (slow)"] },
            { t: "callout", variant: "tip", title: "Start narrow", text: "Scan the top ports first, then run -p- only on hosts that answer." },
          ] },
        ],
      },
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "03. Service detection" },
            { t: "code", lang: "bash", text: "nmap -sV -sC -oA scans/initial 10.10.10.5" },
            { t: "steps", items: ["Read the -oA output", "Note the version of each open port", "Search each version for known issues"] },
          ] },
          { column: 2, items: [
            { t: "h", text: "04. Scripts" },
            { t: "code", lang: "bash", text: "nmap --script vuln -p 445 10.10.10.5" },
            { t: "callout", variant: "warning", title: "Scope first", text: "Only scan systems you are authorised to test." },
          ] },
        ],
      },
    ],
  },
  {
    id: "defensive-triage",
    name: "Defensive Triage Workflow",
    tag: "Forest · frame title · 2 pages",
    base: "forest-ops",
    dark: true,
    meta: { code: "IR-1", category: "BLUE TEAM (TRIAGE)" },
    header: { label: "(DF-1) DEFENSIVE TRIAGE - PAGE {n}", title: "Alert Triage Workflow", intro: "Preserve evidence before you change anything." },
    pages: [
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "01. Confirm the alert" },
            { t: "steps", items: ["Identify the host and the user", "Check the alert source and time", "Decide: false positive or real?"] },
            { t: "callout", variant: "info", title: "Log first", text: "Save the raw event before you change anything." },
          ] },
          { column: 2, items: [
            { t: "h", text: "02. Scope the impact" },
            { t: "list", lines: ["Other hosts with the same file hash", "Logins from the same IP in the last 24 h", "Outbound connections from the host"] },
            { t: "code", lang: "powershell", text: "Get-WinEvent -LogName Security -MaxEvents 50 | Select-Object TimeCreated, Id, Message" },
          ] },
        ],
      },
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "03. Contain" },
            { t: "callout", variant: "danger", title: "Isolate with care", text: "Isolate the host only after you have a copy of volatile data." },
            { t: "table", headers: ["Action", "Owner"], rows: [["Disable account", "Identity team"], ["Block IP at firewall", "Network team"], ["Isolate host", "SOC lead"]] },
          ] },
          { column: 2, items: [
            { t: "h", text: "04. Close out" },
            { t: "steps", items: ["Write the timeline", "Record the root cause", "Tune the detection rule"] },
          ] },
        ],
      },
    ],
  },
  {
    id: "protocol",
    name: "Protocol Cheat Sheet",
    tag: "Sky · three columns · light",
    base: "sky-blue",
    dark: false,
    meta: { code: "PROTO-1", category: "NETWORKING (PROTOCOLS)" },
    header: { label: "(NW-1) PROTOCOL REFERENCE - PAGE {n}", title: "HTTP Methods and Status Codes", intro: "" },
    pages: [
      {
        columns: 3,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "Methods" },
            { t: "table", headers: ["Method", "Use"], rows: [["GET", "Read"], ["POST", "Create"], ["PUT", "Replace"], ["DELETE", "Remove"], ["HEAD", "Headers only"]] },
          ] },
          { column: 2, items: [
            { t: "h", text: "Status classes" },
            { t: "table", headers: ["Range", "Meaning"], rows: [["2xx", "Success"], ["3xx", "Redirect"], ["4xx", "Client error"], ["5xx", "Server error"]] },
            { t: "code", lang: "http", text: "GET /index.html HTTP/1.1\nHost: example.com" },
          ] },
          { column: 3, items: [
            { t: "h", text: "Common codes" },
            { t: "list", lines: ["200 OK", "301 Moved permanently", "401 Unauthorized", "403 Forbidden", "404 Not found", "500 Internal server error"] },
            { t: "callout", variant: "info", title: "401 vs 403", text: "401: not logged in. 403: logged in but not allowed." },
          ] },
        ],
      },
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "Well-known ports" },
            { t: "table", headers: ["Port", "Service"], rows: [["22", "SSH"], ["53", "DNS"], ["80", "HTTP"], ["443", "HTTPS"], ["445", "SMB"]] },
          ] },
          { column: 2, items: [
            { t: "h", text: "Request body" },
            { t: "code", lang: "json", text: "{\n  \"user\": \"alice\"\n}" },
          ] },
        ],
      },
    ],
  },
  {
    id: "minimal-print",
    name: "Minimal Print Light",
    tag: "White · outline boxes · page numbers",
    base: "clean-modern",
    dark: false,
    meta: { code: "REF-1", category: "REFERENCE" },
    header: { label: "REFERENCE - PAGE {n}", title: "Git Command Reference", intro: "" },
    theme: { headingColor: "#111827", textColor: "#1f2937", accentColor: "#2563eb" },
    page: { background: "#ffffff", paper: "plain", boxStyle: "outline", pageNumbers: true },
    box: { background: "#ffffff", borderColor: "#cbd5e1", glowColor: undefined, radius: 4 },
    pages: [
      {
        columns: 2,
        boxes: [
          { column: 1, items: [
            { t: "h", text: "Setup" },
            { t: "code", lang: "bash", text: "git config --global user.name \"Your Name\"" },
            { t: "h", text: "Daily loop" },
            { t: "code", lang: "bash", text: "git status\ngit add -p\ngit commit -m \"message\"" },
          ] },
          { column: 2, items: [
            { t: "table", headers: ["Command", "Does"], rows: [["git log --oneline", "Short history"], ["git switch -c name", "New branch"], ["git stash", "Park changes"]] },
            { t: "callout", variant: "tip", title: "Undo", text: "git restore <file> discards unstaged edits to that file." },
          ] },
        ],
      },
    ],
  },
];
