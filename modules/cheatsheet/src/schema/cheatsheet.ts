import { z } from "zod";

/** Current `.csheet.json` schema version. Older versions get migrated before validation. */
export const SCHEMA_VERSION = "1.0.0" as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Expected #RRGGBB");

const textBlock = z.object({
  id: z.string(),
  type: z.literal("text"),
  role: z.enum(["heading", "paragraph", "list"]),
  content: z.string(),
  style: z.object({
    color: hex,
    backgroundColor: z.string(),
    fontSize: z.number().positive(),
    fontWeight: z.number().int(),
    align: z.enum(["left", "center", "right"]),
  }),
});

const codeBlock = z.object({
  id: z.string(),
  type: z.literal("code"),
  language: z.enum(["bash", "powershell", "python", "sql", "http", "json", "yaml"]),
  content: z.string(),
  style: z.object({
    theme: z.string(),
    fontSize: z.number().positive(),
    showLineNumbers: z.boolean(),
  }),
});

/** Header row plus body rows. Cells are plain text. */
const tableBlock = z.object({
  id: z.string(),
  type: z.literal("table"),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  style: z.object({
    headerBg: hex,
    headerColor: hex,
    stripeBg: hex,
    borderColor: hex,
    fontSize: z.number().positive(),
  }),
});

/** Coloured note box: info, tip, warning, or danger. */
const calloutBlock = z.object({
  id: z.string(),
  type: z.literal("callout"),
  variant: z.enum(["info", "tip", "warning", "danger"]),
  title: z.string(),
  content: z.string(),
  style: z.object({
    background: hex,
    borderColor: hex,
    textColor: hex,
  }),
});

/** Numbered steps, one per line in the content. */
const stepsBlock = z.object({
  id: z.string(),
  type: z.literal("steps"),
  items: z.array(z.string()),
  style: z.object({
    color: hex,
    fontSize: z.number().positive(),
  }),
});

const flowNode = z.object({
  id: z.string(),
  kind: z.enum(["start", "process", "decision", "alert", "end"]),
  label: z.string().max(200),
  /** Centre position in block units. Absent means the automatic layout places the node. */
  x: z.number().min(-10000).max(10000).optional(),
  y: z.number().min(-10000).max(10000).optional(),
});

const flowEdge = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  label: z.string().max(60),
});

/** Node-and-edge decision diagram. Positions are computed by the layout, not stored. */
const flowchartBlock = z.object({
  id: z.string(),
  type: z.literal("flowchart"),
  nodes: z.array(flowNode).max(40),
  edges: z.array(flowEdge).max(80),
  style: z.object({
    accent: hex,
    fontSize: z.number().positive(),
  }),
});

export type TextBlock = z.infer<typeof textBlock>;
export type CodeBlock = z.infer<typeof codeBlock>;
export type TableBlock = z.infer<typeof tableBlock>;
export type CalloutBlock = z.infer<typeof calloutBlock>;
export type StepsBlock = z.infer<typeof stepsBlock>;
export type FlowchartBlock = z.infer<typeof flowchartBlock>;
export type FlowNodeKind = FlowchartBlock["nodes"][number]["kind"];

export interface Container {
  id: string;
  type: "container";
  column: number;
  order: number;
  style: {
    variant: string;
    background: string;
    borderColor: string;
    glowColor?: string;
    borderRadius: number;
    padding: number;
  };
  children: Array<Leaf | Container>;
}

/** Anything that can sit inside a container. */
export type Leaf = TextBlock | CodeBlock | TableBlock | CalloutBlock | StepsBlock | FlowchartBlock;

/** Anything in a page: a top-level container or a leaf block. */
export type Block = Container | Leaf;

const containerBlock = (): z.ZodType<Container> =>
  z.lazy(() =>
    z.object({
      id: z.string(),
      type: z.literal("container"),
      column: z.number().int().min(1).max(4),
      order: z.number().int(),
      style: z.object({
        variant: z.string(),
        background: hex,
        borderColor: hex,
        glowColor: hex.optional(),
        borderRadius: z.number().min(0),
        padding: z.number().min(0),
      }),
      children: z.array(z.union([textBlock, codeBlock, tableBlock, calloutBlock, stepsBlock, flowchartBlock, containerBlock()])),
    }),
  );

export const pageSchema = z.object({
  id: z.string(),
  settings: z.object({
    size: z.enum(["a4", "letter", "custom"]),
    orientation: z.enum(["portrait", "landscape"]),
    columns: z.number().int().min(1).max(4),
    columnGap: z.number().min(0),
    showColumnDividers: z.boolean(),
    spacing: z.enum(["compact", "normal", "airy"]).default("normal"),
    boxStyle: z.enum(["glow", "solid", "outline"]).default("glow"),
    pageNumbers: z.boolean().default(false),
    paper: z.enum(["plain", "lined", "grid", "dots", "glow", "halftone", "starry", "stripes"]).default("plain"),
    /** grow: the page stretches to fit its content. fixed: the page keeps its size and flags overflow. */
    overflow: z.enum(["grow", "fixed"]).default("grow"),
    margins: z.number().min(0),
    background: hex,
    texture: z.object({
      preset: z.string(),
      tint: hex,
      opacity: z.number().min(0).max(1),
      scale: z.number().positive(),
    }),
  }),
  blocks: z.array(containerBlock()),
});

export const cheatsheetSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  meta: z.object({
    title: z.string().min(1),
    code: z.string(),
    category: z.string(),
    author: z.string(),
    updatedAt: z.string().datetime(),
  }),
  themeDefaults: z.object({
    fontFamily: z.string(),
    monoFontFamily: z.string(),
    titleFont: z.string().default("Inter"),
    accentColor: hex,
    headingColor: hex.default("#f8fafc"),
    textColor: hex.default("#e5e7eb"),
    highlightColor: hex.default("#fbbf24"),
    textScale: z.number().min(0.6).max(1.6).default(1),
    lineSpacing: z.number().min(1).max(2.5).default(1.5),
    justified: z.boolean().default(false),
    titleCaps: z.boolean().default(false),
    titleAlign: z.enum(["left", "center"]).default("left"),
    labelStyle: z.enum(["outline", "filled", "banner"]).default("outline"),
    headerLayout: z.enum(["pill", "rule", "frame", "stripe", "minimal"]).default("pill"),
    titleUnderline: z.boolean().default(false),
    contrastWarningThreshold: z.number().positive(),
  }),
  /** Header printed at the top of every page. `{n}` in the label becomes the page number. */
  header: z
    .object({
      show: z.boolean().default(true),
      label: z.string().default("(PT-1) PENETRATION TESTING - PAGE {n}"),
      title: z.string().default("Untitled cheat sheet"),
      intro: z.string().default(""),
      firstNumber: z.number().int().min(0).default(1),
    })
    .default({}),
  /** When on, Auto-grow pages that overflow flow their extra boxes onto new pages automatically. */
  autoFlow: z.boolean().default(true),
  pages: z.array(pageSchema),
});

export type Cheatsheet = z.infer<typeof cheatsheetSchema>;
export type Page = z.infer<typeof pageSchema>;

/** Migration registry: each entry upgrades a payload from one version to the next. */
export const migrations: Record<string, (raw: unknown) => unknown> = {};

/** Parse raw JSON text into a validated Cheatsheet, or throw a readable error. */
export function parseCheatsheet(text: string): Cheatsheet {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON.");
  }
  const version = (raw as { schemaVersion?: string })?.schemaVersion ?? "";
  const migrate = migrations[version];
  if (migrate) raw = migrate(raw);
  const result = cheatsheetSchema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`Invalid cheatsheet at ${issue.path.join(".") || "root"}: ${issue.message}`);
  }
  return result.data;
}

export function emptyCheatsheet(title = "Untitled Cheatsheet"): Cheatsheet {
  return {
    schemaVersion: SCHEMA_VERSION,
    meta: { title, code: "", category: "", author: "", updatedAt: new Date().toISOString() },
    themeDefaults: {
      fontFamily: "Inter",
      monoFontFamily: "JetBrains Mono",
      titleFont: "Inter",
      accentColor: "#38bdf8",
      headingColor: "#f8fafc",
      textColor: "#e5e7eb",
      highlightColor: "#fbbf24",
      textScale: 1,
      lineSpacing: 1.5,
      justified: false,
      titleCaps: false,
      titleUnderline: false,
      titleAlign: "left",
      labelStyle: "outline",
      headerLayout: "pill",
      contrastWarningThreshold: 4.5,
    },
    header: { show: true, label: "(PT-1) PENETRATION TESTING - PAGE {n}", title: title, intro: "", firstNumber: 1 },
    autoFlow: true,
    pages: [
      {
        id: "page-1",
        settings: {
          size: "letter",
          orientation: "portrait",
          columns: 2,
          columnGap: 16,
          showColumnDividers: false,
          spacing: "normal",
          boxStyle: "glow",
          pageNumbers: false,
          paper: "plain",
          overflow: "grow",
          margins: 24,
          background: "#0d1117",
          texture: { preset: "dot-matrix", tint: "#38bdf8", opacity: 0.14, scale: 1 },
        },
        blocks: [],
      },
    ],
  };
}
