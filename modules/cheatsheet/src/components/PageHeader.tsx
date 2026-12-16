import type { CSSProperties } from "react";
import type { Cheatsheet } from "../schema/cheatsheet";
import { expandLabel } from "../lib/header";

type Theme = Cheatsheet["themeDefaults"];

/** The header printed at the top of every page. Layout, colours, and fonts follow the document theme. */
export function PageHeader({ header, pageNumber, theme }: { header: Cheatsheet["header"]; pageNumber: number; theme: Theme }) {
  const label = header.label ? expandLabel(header.label, pageNumber) : "";
  const align = theme.titleAlign;
  const title: CSSProperties = {
    margin: "0 0 4px", fontFamily: "var(--title-font)", color: "var(--heading-color)",
    fontSize: "calc(34px * var(--text-scale))", lineHeight: 1.12,
    textTransform: "var(--title-transform)" as "none", textDecoration: "var(--title-decoration)",
  };
  const intro = header.intro ? <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--muted, #8a94a8)", fontFamily: "var(--text-font)" }}>{header.intro}</p> : null;
  const wrap: CSSProperties = { marginBottom: "calc(16px * var(--space))", textAlign: align };

  switch (theme.headerLayout) {
    case "rule":
      return (
        <header style={{ ...wrap, textAlign: "left", borderBottom: "3px solid var(--accent)", paddingBottom: 10 }}>
          {label && <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: "var(--accent)", marginBottom: 6 }}>{label}</div>}
          <h1 style={title}>{header.title}</h1>
          {intro}
        </header>
      );
    case "frame":
      return (
        <header style={{ ...wrap, textAlign: "center" }}>
          {label && <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1.2, textTransform: "uppercase", color: "var(--accent)", marginBottom: 8 }}>{label}</div>}
          <div style={{ border: "2px solid var(--accent)", outline: "1px solid var(--accent)", outlineOffset: 4, padding: "14px 18px" }}>
            <h1 style={{ ...title, textAlign: "center", margin: 0 }}>{header.title}</h1>
          </div>
          {intro}
        </header>
      );
    case "stripe":
      return (
        <header style={{ ...wrap, background: "var(--accent)", color: "var(--label-ink, #0b0f14)", margin: "-4px -4px calc(16px * var(--space))", padding: "14px 16px", borderRadius: 4 }}>
          {label && <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6 }}>{label}</div>}
          <h1 style={{ ...title, color: "inherit", margin: 0 }}>{header.title}</h1>
          {intro && <p style={{ ...intro.props.style, color: "inherit", opacity: 0.85 }}>{header.intro}</p>}
        </header>
      );
    case "minimal":
      return (
        <header style={wrap}>
          {label && <div style={{ fontSize: 12, color: "var(--muted, #8a94a8)", marginBottom: 4, letterSpacing: 0.6 }}>{label}</div>}
          <h1 style={{ ...title, fontSize: "calc(40px * var(--text-scale))", fontWeight: 800 }}>{header.title}</h1>
          {intro}
        </header>
      );
    case "pill":
    default: {
      const banner = theme.labelStyle === "banner";
      const labelCss: CSSProperties = theme.labelStyle === "filled"
        ? { background: "var(--accent)", color: "var(--label-ink, #fff)", border: "1px solid transparent" }
        : banner
          ? { background: "var(--accent)", color: "var(--label-ink, #111)", border: "none", borderRadius: 4, display: "block", textAlign: "center", padding: "8px 14px", fontWeight: 700 }
          : { border: "1px solid var(--accent)", color: "var(--accent)", background: "transparent" };
      return (
        <header style={wrap}>
          {label && (
            <span style={{ display: banner ? "block" : "inline-block", borderRadius: banner ? 4 : 999,
              padding: banner ? "8px 14px" : "5px 16px", fontSize: 14, fontWeight: 600, letterSpacing: 0.6,
              textTransform: "uppercase", marginBottom: 10, fontFamily: "var(--text-font)", ...labelCss }}>
              {label}
            </span>
          )}
          <h1 style={{ ...title, textAlign: "center", margin: 0 }}>{header.title}</h1>
          {intro}
        </header>
      );
    }
  }
}
