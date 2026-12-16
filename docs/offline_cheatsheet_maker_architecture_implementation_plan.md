# Project Specification: Offline Cheatsheet Studio (v1.0 Blueprint)

## 1. Project Vision & Core Objectives

An open-source, offline-first desktop application built for technical practitioners and cybersecurity learners to create high-density, visually elevated reference sheets (offensive/defensive tool guides, workflows, command tables, and decision flowcharts).

### Guiding Principles

* **Visual Freedom Without Bloat:** Complete control over typography, text/highlight colors, container borders/glows, and procedural page textures—solving the rigid styling constraints of existing web-based tools.

* **Context-Aware UI:** A clean canvas-first workspace with a dynamic inspector that automatically swaps controls based on what is selected (`Page`, `Container`, `Text`, `Code`, `Table`, `Callout`, or `Flowchart`), paired with predictable **"Apply to All"** batch styling.

* **Lean, Maintainable Stack:** Built strictly with **Rust (Tauri v2)** and **TypeScript (React)** to eliminate multi-toolchain friction, simplify builds, and lower the barrier for open-source contributors.

* **Security by Design:** Zero-trust desktop boundaries, strict Content Security Policies (both inside the app and in exported HTML), validated schema parsing, and sanitized rendering from day one.

## 2. Scope Definition (v1.0)

### In Scope (What We Are Building)

* **Multi-Page Cheatsheet Editor:** Portrait/Landscape layouts (A4, US Letter, Custom), 1–4 configurable columns, adjustable margins, and column dividers.

* **Domain-Native Block System:**

  * **Containers / Cards:** Customizable borders, glow effects, backgrounds, padding, and badges.

  * **Rich Text Blocks:** Headings, paragraphs, ordered/unordered/tree lists, inline code pills, and full RGB/Hex text & highlight colors.

  * **Code Snippet Blocks:** Multi-language syntax highlighting (`bash`, `powershell`, `python`, `sql`, `http`, `json`, `yaml`), line numbers, and compact/copyable export modes.

  * **Structured Tables:** Flag/command reference tables with customizable headers, striping, and cell padding.

  * **Callout / Tip Blocks:** Styled warning, info, pro-tip, and operational caution boxes.

  * **Interactive Flowcharts:** Node-and-edge decision diagrams (Start/End, Process, Decision Diamond, Alert) with labeled branches (`Yes`/`No`) and SVG export fidelity.

* **Procedural Page Textures:** Composable, GPU-friendly CSS/SVG background patterns (dot matrix, grids, scanlines, circuit traces, paper grain) with configurable tint color, scale, and opacity—verified to survive print/PDF export.

* **Dynamic Inspector & Style Inheritance:** Context-swapping property controls with deterministic **"Apply to All"** batch propagation and optional contrast-ratio warnings.

* **Lossless Project Format & Exports:**

  * `.csheet.json` versioned project files with schema validation and forward-compatible migration hooks.

  * Standalone, self-contained offline `.html` export (with embedded styles/assets and strict CSP).

  * High-precision print-ready `.pdf` export preserving backgrounds, textures, and clean page breaks.

### Out of Scope for v1.0 (Deferred to Future Releases)

* Real-time cloud sync or multi-user collaboration (this is strictly offline-first).

* External Go/Python worker processes (only introduced later if a measurable performance bottleneck demands it).

* Freehand vector illustration tools (flowcharts use structured node/port graphs rather than arbitrary pen paths).

* Plugin marketplace or third-party scripting runtime.

## 3. Technology Stack

| Layer | Technology | Responsibility | 
| ----- | ----- | ----- | 
| **Desktop Shell & Core Host** | **Rust + Tauri v2** | Window lifecycle, native file dialogs, path canonicalization, bounded file I/O, strict capability ACLs, and native print/PDF invocation. | 
| **Frontend Framework** | **React 19 + TypeScript** | Live WYSIWYG canvas, dynamic context inspector, command-pattern Undo/Redo engine, SVG flowchart renderer, and HTML bundler. | 
| **Styling & Design System** | **Tailwind CSS + CSS Variables** | Sleek dark/light studio chrome, scoped document theme tokens, and `@media print` pagination rules. | 
| **State & Schema Validation** | **Zustand (or Reducer) + Zod** | Normalized document state, transactional command history, strict `.csheet.json` runtime validation, and version migrations. | 
| **Syntax & Sanitization** | **Shiki / Prism + DOMPurify** | Accurate command/code syntax highlighting and strict HTML/SVG sanitization for previews and exports. | 

### Why Two Languages Instead of Four?

Keeping the core stack strictly to **Rust + TypeScript** ensures:

1. A single unified build and CI pipeline (`cargo` + `npm/pnpm`).

2. Zero IPC serialization overhead for HTML bundling, linting, or schema migrations (handled directly in TypeScript).

3. Lower contributor friction for open-source developers auditing or extending the codebase.

## 4. Architecture, Data Schema & Style Rules

### 4.1 Style Inheritance & "Apply to All" Rule

To prevent ambiguous state when mixing global and per-block edits:

* **Explicit Override Model:** Every block stores its own explicit style properties initialized from the active theme preset.

* **"Apply to All" Behavior:** Clicking *"Apply to All"* on a property (or style group) overwrites that specific property across all matching block types on the current page (or entire document, per user choice) as a single undoable command.

* **Reset to Default:** Every block provides a one-click *"Reset Style"* action that reverts its properties back to the document's active theme defaults.

### 4.2 Versioned Document Schema (`.csheet.json` v1.0.0)

All blocks—including **Tables**, **Callouts**, and **Flowcharts**—are defined in the initial schema so future updates never require breaking file-format rewrites:

```
{
  "schemaVersion": "1.0.0",
  "meta": {
    "title": "Nmap Reference Sheet",
    "code": "SEC-1",
    "category": "NETWORKING (TOOLS)",
    "author": "baizhi2503",
    "updatedAt": "2026-12-15T00:00:00Z"
  },
  "themeDefaults": {
    "fontFamily": "Inter",
    "monoFontFamily": "JetBrains Mono",
    "accentColor": "#38bdf8",
    "contrastWarningThreshold": 4.5
  },
  "pages": [
    {
      "id": "page-1",
      "settings": {
        "size": "letter",
        "orientation": "portrait",
        "columns": 2,
        "columnGap": 16,
        "showColumnDividers": false,
        "margins": 24,
        "background": "#0d1117",
        "texture": {
          "preset": "dot-matrix",
          "tint": "#38bdf8",
          "opacity": 0.14,
          "scale": 1.0
        }
      },
      "blocks": [
        {
          "id": "blk-101",
          "type": "container",
          "column": 1,
          "order": 0,
          "style": {
            "variant": "glow-card",
            "background": "#161b22",
            "borderColor": "#30363d",
            "glowColor": "#38bdf8",
            "borderRadius": 10,
            "padding": 14
          },
          "children": [
            {
              "id": "blk-102",
              "type": "text",
              "role": "heading",
              "content": "01. Host Discovery & Ping Sweeps",
              "style": {
                "color": "#f8fafc",
                "backgroundColor": "transparent",
                "fontSize": 16,
                "fontWeight": 700,
                "align": "left"
              }
            },
            {
              "id": "blk-103",
              "type": "code",
              "language": "bash",
              "content": "sudo nmap -sn -n 192.168.1.0/24",
              "style": {
                "theme": "tokyo-night",
                "fontSize": 12,
                "showLineNumbers": false
              }
            },
            {
              "id": "blk-104",
              "type": "table",
              "headers": ["Flag", "Mechanism"],
              "rows": [
                ["-sn", "Ping scan without port scan"],
                ["-Pn", "Treat all hosts as online"]
              ],
              "style": {
                "headerBg": "#1f2937",
                "headerColor": "#38bdf8",
                "stripeBg": "#111827",
                "borderColor": "#374151",
                "fontSize": 11
              }
            },
            {
              "id": "blk-105",
              "type": "callout",
              "variant": "warning",
              "title": "Windows Targets",
              "content": "Always pass -Pn when scanning Windows hosts blocking ICMP.",
              "style": {
                "background": "#2b1d12",
                "borderColor": "#f59e0b",
                "textColor": "#fef3c7"
              }
            },
            {
              "id": "blk-106",
              "type": "flowchart",
              "direction": "TB",
              "nodes": [
                {
                  "id": "n1",
                  "kind": "start",
                  "label": "Target Subnet Identified",
                  "x": 120,
                  "y": 20,
                  "style": { "fill": "#1e293b", "border": "#38bdf8", "color": "#f8fafc" }
                },
                {
                  "id": "n2",
                  "kind": "decision",
                  "label": "Local Ethernet LAN?",
                  "x": 120,
                  "y": 110,
                  "style": { "fill": "#1e293b", "border": "#f59e0b", "color": "#fef3c7" }
                },
                {
                  "id": "n3",
                  "kind": "process",
                  "label": "Run ARP Ping (-PR)",
                  "x": 30,
                  "y": 220,
                  "style": { "fill": "#064e3b", "border": "#10b981", "color": "#ecfdf5" }
                },
                {
                  "id": "n4",
                  "kind": "process",
                  "label": "Run SYN/ACK Ping (-PS/-PA)",
                  "x": 210,
                  "y": 220,
                  "style": { "fill": "#1e1b4b", "border": "#818cf8", "color": "#eef2ff" }
                }
              ],
              "edges": [
                { "id": "e1", "from": "n1", "fromPort": "bottom", "to": "n2", "toPort": "top", "label": "" },
                { "id": "e2", "from": "n2", "fromPort": "left", "to": "n3", "toPort": "top", "label": "Yes" },
                { "id": "e3", "from": "n2", "fromPort": "right", "to": "n4", "toPort": "top", "label": "No" }
              ]
            }
          ]
        }
      ]
    }
  ]
}

```

### 4.3 Schema Migration Pipeline

* On file load, Rust passes raw JSON text to the TypeScript schema loader.

* A sequential migration registry (`migrate_1_0_to_1_1`, etc.) upgrades older `schemaVersion` payloads before running strict **Zod** validation, guaranteeing backward compatibility without silent data loss.

## 5. Security & Licensing Architecture

1. **Tauri v2 Capability Lockdown:**

   * Zero shell execution permissions (`shell:allow-execute` disabled).

   * Filesystem access restricted strictly to user-chosen paths from native OS dialogs, canonicalized in Rust before reading or writing.

2. **Dual Content Security Policy (App + Exported HTML):**

   * **App CSP:** Blocks remote origins, `eval()`, and unauthorized network requests.

   * **Exported HTML CSP:** Every standalone `.html` file embeds a strict `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">` header so shared cheatsheets cannot execute arbitrary scripts even if opened by third parties.

3. **Input Validation & Sanitization:**

   * All rich-text fields pass through **DOMPurify** with a minimal tag allowlist (`<b>`, `<i>`, `<code>`, `<span>`, `<br>`, `<ul>`, `<ol>`, `<li>`).

   * Malformed `.csheet.json` files are rejected safely with human-readable error diagnostics.

4. **Font & Asset Licensing:**

   * Only open-source fonts with explicit embedding permissions (e.g., SIL Open Font License: *Inter*, *JetBrains Mono*, *IBM Plex Mono*) are bundled, with license notices included in `THIRD_PARTY_LICENSES.md`.

## 6. Phased Implementation Plan & Milestones

### Phase 0: Architecture Validation & Print/PDF Spike (Week 1)

**Goal:** De-risk the hardest technical unknowns before writing full UI code.

* **Tasks:**

  * Initialize Tauri v2 + React + TypeScript repository with strict CSP and lint/audit configs.

  * Finalize TypeScript types and Zod schemas for `.csheet.json` v1.0.0 (including flowcharts, tables, and callouts).

  * **Print/PDF & Texture Spike:** Build a 2-column prototype page with CSS/SVG dot-matrix and scanline textures, enforce `print-color-adjust: exact`, and export to PDF via webview print to verify background survival, crisp vector rendering, and `break-inside: avoid` pagination.

  * Benchmark multi-page SVG/CSS texture rendering performance (target: 60fps zoom/scroll across 6+ pages).

* **Milestone M0 — Spike Verified:** A 2-column textured test sheet exports cleanly to PDF with backgrounds intact and zero layout clipping.

### Phase 1: Core Canvas, Command Undo/Redo & Lean MVP (Weeks 2–3)

**Goal:** Ship a functional end-to-end vertical slice with rock-solid state management.

* **Tasks:**

  * Implement command-pattern state store (`Execute`, `Undo`, `Redo`) for all document mutations.

  * Build single-page and multi-column canvas renderer supporting `Container`, `Text`, and `Code` blocks.

  * Build the context-swapping **Dynamic Inspector** for `Page`, `Container`, `Text` (with full color pickers), and `Code`.

  * Implement safe Rust file I/O commands (`save_project`, `load_project`) with Zod validation and standalone sanitized `.html` export.

* **Milestone M1 — Working MVP:** Ability to create, edit, undo/redo, save/reload `.csheet.json`, and export a styled standalone HTML cheatsheet offline.

### Phase 2: Complete Block Suite, Flowcharts & Style Engine (Weeks 4–5)

**Goal:** Deliver the signature domain features and elevated customization controls.

* **Tasks:**

  * Build the interactive **SVG Flowchart Editor** (add/delete nodes, decision diamonds, port-to-port orthogonal/curved connectors, branch labels, and color theming).

  * Implement **Table** and **Callout** blocks along with their dedicated dynamic inspector panels.

  * Implement deterministic **"Apply to All"** batch propagation and *"Reset Style"* across blocks, plus optional WCAG contrast warning indicators.

  * Expand procedural page textures to 20–30 benchmarked presets with live tint, scale, and opacity controls.

  * Add security unit/fuzz tests for malformed `.csheet.json` inputs and XSS payloads in rich-text/HTML export.

* **Milestone M2 — Feature Complete:** Full recreation of a complex 6-page security reference (e.g., Metasploit or Nmap with flowcharts, tables, and custom textures) inside the app.

### Phase 3: Multi-Page Pagination, Templates & PDF Polish (Week 6)

**Goal:** Make multi-page document authoring effortless and print-reliable.

* **Tasks:**

  * Add multi-page management (add, reorder, duplicate, delete pages) and `Auto-grow` vs. `Fixed-page` overflow modes.

  * Refine `@media print` rules and PDF export workflow for exact margin, page-number, and header/footer consistency.

  * Ship 4 built-in cybersecurity starter templates (*Offensive Tool Reference*, *Defensive Triage Workflow*, *Protocol Cheat Sheet*, *Minimal Print Light*).

* **Milestone M3 — Release Candidate:** Zero-defect PDF and HTML exports across all built-in templates on Linux and Windows.

### Phase 4: Hardening, Documentation & Open-Source Release (Week 7)

**Goal:** Prepare the repository for public release, security scrutiny, and community contributions.

* **Tasks:**

  * Set up GitHub Actions CI (`cargo clippy`, `cargo audit`, `npm audit`, TypeScript typecheck, schema fuzz tests).

  * Write user guide, keyboard shortcut sheet, `CONTRIBUTING.md`, `SECURITY.md`, and `THIRD_PARTY_LICENSES.md`.

  * Tag `v1.0.0` and publish cross-platform desktop installers.

* **Milestone M4 — Public v1.0.0 Release:** Live open-source repository with downloadable offline binaries and complete documentation.