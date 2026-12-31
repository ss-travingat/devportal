/** Copies a drawing as a picture, twice as sharp as the screen. */

const SVG = "http://www.w3.org/2000/svg";
const SCALE = 2;
const EDGE = 28;

const FONT = "system-ui, sans-serif";

/** Breaks a line where it gets wider than its box. A single long word stays whole. */
export function wrap(line: string, fits: (text: string) => boolean): string[] {
  const rows: string[] = [];
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const longer = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
    if (rows.length && fits(longer)) rows[rows.length - 1] = longer;
    else rows.push(word);
  }
  return rows;
}

/** HTML inside an svg makes browsers refuse to export the picture, so Mermaid's HTML labels become svg text. */
function withPlainText(drawing: SVGSVGElement): SVGSVGElement {
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  const ruler = document.createElement("canvas").getContext("2d");
  const originals = drawing.querySelectorAll("foreignObject");
  copy.querySelectorAll("foreignObject").forEach((label, i) => {
    const size = (name: string) => parseFloat(label.getAttribute(name) ?? "") || 0;
    label.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    const style = getComputedStyle(originals[i].querySelector("span, p, div") ?? originals[i]);
    // The picture can't use the page's own font, and another one can be a little wider.
    if (ruler) ruler.font = `${style.fontWeight} ${style.fontSize} ${FONT}`;
    const fits = (text: string) => !ruler || ruler.measureText(text).width <= size("width") * 1.08;
    const lines = (label.textContent ?? "").split("\n").flatMap((line) => wrap(line, fits));
    const height = parseFloat(style.fontSize) * 1.5 || 24;
    const text = document.createElementNS(SVG, "text");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("style", `fill:${style.color};font-size:${style.fontSize};font-family:${FONT};font-weight:${style.fontWeight}`);
    // Words on an arrow stand on a patch of background, or the line would run through them.
    if (originals[i].closest(".edgeLabel")) {
      text.style.stroke = getComputedStyle(drawing).getPropertyValue("--color-black-900");
      text.style.strokeWidth = "8px";
      text.style.paintOrder = "stroke";
    }
    lines.forEach((line, n) => {
      const row = document.createElementNS(SVG, "tspan");
      row.setAttribute("x", `${size("x") + size("width") / 2}`);
      row.setAttribute("y", `${size("y") + size("height") / 2 + (n - (lines.length - 1) / 2) * height}`);
      row.textContent = line;
      text.append(row);
    });
    label.replaceWith(text);
  });
  return copy;
}

async function toPng(drawing: SVGSVGElement): Promise<Blob> {
  const box = drawing.viewBox.baseVal;
  const [width, height] = box?.width ? [box.width, box.height] : [drawing.clientWidth, drawing.clientHeight];
  const copy = withPlainText(drawing);
  copy.setAttribute("width", `${width}`);
  copy.setAttribute("height", `${height}`);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = Math.round((width + 2 * EDGE) * SCALE);
  canvas.height = Math.round((height + 2 * EDGE) * SCALE);
  const paper = canvas.getContext("2d");
  if (!paper) throw new Error("No canvas");
  paper.fillStyle = getComputedStyle(drawing).getPropertyValue("--color-black-900").trim();
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.drawImage(image, EDGE * SCALE, EDGE * SCALE, width * SCALE, height * SCALE);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("No picture"))), "image/png"));
}

/** Puts it on the clipboard, or saves it as a file where the browser doesn't allow that. Says which. */
export async function copyDrawing(drawing: SVGSVGElement): Promise<string> {
  const png = toPng(drawing);
  try {
    // Safari only allows this right after the press, so it gets the picture before it is finished.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return "Copied as an image";
  } catch {
    const url = URL.createObjectURL(await png);
    const link = document.createElement("a");
    link.href = url;
    link.download = "diagram.png";
    link.click();
    URL.revokeObjectURL(url);
    return "Saved as an image";
  }
}
