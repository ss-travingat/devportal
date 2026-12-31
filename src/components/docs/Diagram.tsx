"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DiagramFrame } from "@/components/ui/doc";
import { Spinner } from "@/design-system";
import { copyDrawing } from "@/lib/copy-drawing";
import styles from "./docs.module.css";

/** Draws Mermaid code in the theme's colours. */
async function draw(id: string, code: string, near: HTMLElement): Promise<string> {
  const theme = getComputedStyle(near);
  const colour = (name: string) => theme.getPropertyValue(`--color-${name}`).trim();
  const [{ default: mermaid }] = await Promise.all([import("mermaid"), document.fonts?.ready]);
  // Mermaid can't read CSS variables: it works other shades out from these.
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    darkMode: true,
    themeVariables: {
      background: colour("black-900"),
      primaryColor: colour("black-300"),
      mainBkg: colour("black-300"),
      primaryTextColor: colour("white-50"),
      titleColor: colour("white-50"),
      primaryBorderColor: colour("white-700"),
      nodeBorder: colour("white-700"),
      lineColor: colour("white-400"),
      secondaryColor: colour("black-700"),
      tertiaryColor: colour("black-800"),
      clusterBkg: colour("black-800"),
      edgeLabelBackground: colour("black-700"),
      fontFamily: theme.fontFamily,
    },
  });
  // It measures its words in a temporary element, which would take part in the page's layout. This one is out of sight.
  const scratch = document.createElement("div");
  scratch.setAttribute("aria-hidden", "true");
  scratch.style.cssText = "position:fixed;left:-10000px;top:0;width:1200px;visibility:hidden;overflow:hidden";
  document.body.append(scratch);
  try {
    return (await mermaid.render(id, code, scratch)).svg;
  } finally {
    scratch.remove();
  }
}

export function Diagram({ code, under }: { code: string; /** The heading it is under, which says what it shows. */ under: string }) {
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const box = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    if (!box.current) return;
    draw(id, code, box.current).then(
      (drawn) => !gone && setSvg(drawn),
      (error) => {
        console.error("A diagram couldn't be drawn:", error);
        if (!gone) setFailed(true);
      },
    );
    return () => {
      gone = true;
    };
  }, [id, code]);

  if (failed)
    return (
      <div>
        <p role="alert">This diagram couldn&apos;t be drawn. Its code:</p>
        <pre tabIndex={0}>
          <code>{code}</code>
        </pre>
      </div>
    );
  if (!svg)
    return (
      <div ref={box} className={styles.diagramNote}>
        <Spinner size={24} color="color-white-400" label="Drawing the diagram" />
      </div>
    );
  return (
    <DiagramFrame label={under ? `Diagram: ${under}` : "Diagram"} onCopy={copyDrawing}>
      <div className={styles.drawn} dangerouslySetInnerHTML={{ __html: svg }} />
    </DiagramFrame>
  );
}
