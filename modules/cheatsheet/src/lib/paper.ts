/** Paper textures. Each is pure CSS, so it draws on screen and in print with no images. */
export const PAPERS = [
  { id: "plain", label: "Plain" },
  { id: "lined", label: "Lined" },
  { id: "grid", label: "Grid" },
  { id: "dots", label: "Dots" },
  { id: "glow", label: "Colour glow" },
  { id: "halftone", label: "Halftone dots" },
  { id: "starry", label: "Starry" },
  { id: "stripes", label: "Stripes" },
  { id: "scanlines", label: "Scanlines" },
  { id: "crosshatch", label: "Crosshatch" },
  { id: "checker", label: "Checker" },
  { id: "bigdots", label: "Big dots" },
  { id: "blueprint", label: "Blueprint" },
  { id: "circuit", label: "Circuit" },
  { id: "vignette", label: "Vignette" },
  { id: "margin", label: "Margin rule" },
  { id: "diagonal", label: "Fine diagonal" },
  { id: "waves", label: "Waves" },
  { id: "ticks", label: "Ticks" },
  { id: "tartan", label: "Tartan" },
] as const;

export type PaperId = (typeof PAPERS)[number]["id"];

const ink = "color-mix(in srgb, var(--accent) 22%, transparent)";
const faint = "color-mix(in srgb, var(--text-color) 9%, transparent)";

/** Background layers and tile sizes for a paper id. Colours follow the page's theme variables. */
export function paperStyle(paper: string): { backgroundImage: string; backgroundSize: string } {
  switch (paper) {
    case "lined":
      return { backgroundImage: `linear-gradient(transparent 27px, ${faint} 28px)`, backgroundSize: "100% 28px" };
    case "grid":
      return {
        backgroundImage: `linear-gradient(${faint} 1px, transparent 1px), linear-gradient(90deg, ${faint} 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
      };
    case "dots":
      return { backgroundImage: `radial-gradient(circle, ${faint} 1.2px, transparent 1.6px)`, backgroundSize: "16px 16px" };
    case "glow":
      return {
        backgroundImage: `radial-gradient(circle at 12% 18%, ${ink}, transparent 45%), radial-gradient(circle at 88% 82%, color-mix(in srgb, var(--highlight) 18%, transparent), transparent 50%)`,
        backgroundSize: "100% 100%",
      };
    case "halftone":
      return {
        backgroundImage: `radial-gradient(circle, ${faint} 1px, transparent 1.4px), radial-gradient(circle at 80% 90%, ${ink}, transparent 60%)`,
        backgroundSize: "8px 8px, 100% 100%",
      };
    case "starry":
      return {
        backgroundImage: [
          "radial-gradient(1.5px 1.5px at 20px 30px, var(--highlight), transparent)",
          "radial-gradient(1px 1px at 90px 120px, var(--text-color), transparent)",
          "radial-gradient(1px 1px at 150px 40px, var(--accent), transparent)",
          "radial-gradient(1.5px 1.5px at 60px 160px, var(--text-color), transparent)",
          "radial-gradient(1px 1px at 180px 150px, var(--highlight), transparent)",
        ].join(","),
        backgroundSize: "200px 200px",
      };
    case "stripes":
      return { backgroundImage: `repeating-linear-gradient(45deg, ${faint} 0 2px, transparent 2px 14px)`, backgroundSize: "auto" };
    case "scanlines":
      return { backgroundImage: `repeating-linear-gradient(0deg, ${faint} 0 1px, transparent 1px 4px)`, backgroundSize: "auto" };
    case "crosshatch":
      return { backgroundImage: `linear-gradient(45deg, ${faint} 1px, transparent 1px), linear-gradient(-45deg, ${faint} 1px, transparent 1px)`, backgroundSize: "14px 14px" };
    case "checker":
      return { backgroundImage: `conic-gradient(${faint} 25%, transparent 0 50%, ${faint} 0 75%, transparent 0)`, backgroundSize: "24px 24px" };
    case "bigdots":
      return { backgroundImage: `radial-gradient(circle, ${ink} 3px, transparent 3.5px)`, backgroundSize: "30px 30px" };
    case "blueprint":
      return {
        backgroundImage: `linear-gradient(${faint} 1px, transparent 1px), linear-gradient(90deg, ${faint} 1px, transparent 1px), linear-gradient(${ink} 1px, transparent 1px), linear-gradient(90deg, ${ink} 1px, transparent 1px)`,
        backgroundSize: "10px 10px, 10px 10px, 50px 50px, 50px 50px",
      };
    case "circuit":
      return {
        backgroundImage: `radial-gradient(circle, var(--accent) 1.5px, transparent 2px), linear-gradient(${ink} 1px, transparent 1px), linear-gradient(90deg, ${ink} 1px, transparent 1px)`,
        backgroundSize: "40px 40px, 40px 40px, 40px 40px",
      };
    case "vignette":
      return { backgroundImage: `radial-gradient(ellipse at center, transparent 55%, ${ink} 100%)`, backgroundSize: "100% 100%" };
    case "margin":
      return { backgroundImage: `linear-gradient(90deg, transparent 22px, ${ink} 22px, ${ink} 23px, transparent 23px)`, backgroundSize: "100% 100%" };
    case "diagonal":
      return { backgroundImage: `repeating-linear-gradient(-45deg, ${faint} 0 1px, transparent 1px 8px)`, backgroundSize: "auto" };
    case "waves":
      return { backgroundImage: `radial-gradient(circle at 50% 0%, transparent 9px, ${faint} 10px, transparent 11px)`, backgroundSize: "22px 22px" };
    case "ticks":
      return { backgroundImage: `repeating-linear-gradient(90deg, ${faint} 0 1px, transparent 1px 10px)`, backgroundSize: "auto" };
    case "tartan":
      return {
        backgroundImage: `repeating-linear-gradient(0deg, ${ink} 0 6px, transparent 6px 12px), repeating-linear-gradient(90deg, ${faint} 0 6px, transparent 6px 12px)`,
        backgroundSize: "auto",
      };
    default:
      return { backgroundImage: "none", backgroundSize: "auto" };
  }
}
