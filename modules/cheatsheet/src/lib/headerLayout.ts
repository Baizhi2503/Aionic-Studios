import type { Cheatsheet } from "../schema/cheatsheet";

/** Layout of the page header. Each theme picks one; the same rules drive the canvas and the export. */
export type HeaderLayout = Cheatsheet["themeDefaults"]["headerLayout"];

export const HEADER_LAYOUTS: { id: HeaderLayout; label: string }[] = [
  { id: "pill", label: "Pill label, centred title" },
  { id: "rule", label: "Left label, rule under title" },
  { id: "frame", label: "Title inside a frame" },
  { id: "stripe", label: "Full-width coloured band" },
  { id: "minimal", label: "Title only" },
];
