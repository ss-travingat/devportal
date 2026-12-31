import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Contents, DiagramFrame, docHeadings, DocText } from "@/components/ui/doc";

const docs = join(import.meta.dirname, "../../src/docs");

describe("docHeadings", () => {
  it("leaves out comments in commands, and gives repeated headings their own id", () => {
    const text = "## Checks\n\n```bash\n# not a heading\n## nor this\n```\n\n### Card links read `travingat.com/c/<name>`\n\n## Checks\n";
    expect(docHeadings(text)).toEqual([
      { level: 2, text: "Checks", id: "checks" },
      { level: 3, text: "Card links read travingat.com/c/<name>", id: "card-links-read-travingatcomcname" },
      { level: 2, text: "Checks", id: "checks-2" },
    ]);
  });

  // The contents list and the page work the ids out separately; a difference would be a link that goes nowhere.
  it.each(readdirSync(docs).filter((file) => file.endsWith(".md")))("matches the headings on the page: %s", (file) => {
    const text = readFileSync(join(docs, file), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
    const { container } = render(<DocText>{text}</DocText>);
    const drawn = [...container.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((heading) => heading.id);
    expect(drawn.length).toBeGreaterThan(0);
    expect(docHeadings(text).map((heading) => heading.id)).toEqual(drawn);
  });
});

describe("DocText", () => {
  it("opens only other sites in a new tab", () => {
    render(<DocText>{"[Runbook](/tech-docs/Runbook) [Below](#below) [Docker](https://docker.com)"}</DocText>);
    expect(screen.getByRole("link", { name: "Runbook" })).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "Below" })).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "Docker" })).toHaveAttribute("target", "_blank");
  });

  it("removes scripts from HTML in the text", () => {
    const { container } = render(<DocText>{'Hi <b>there</b> <img src="x" onerror="alert(1)"><script>alert(1)</script>'}</DocText>);
    expect(container.querySelector("b")).toHaveTextContent("there");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).not.toHaveAttribute("onerror");
  });

  it("hands diagrams over and keeps other code as it is", () => {
    const diagram = vi.fn(() => <p>drawn</p>);
    const { container } = render(<DocText diagram={diagram}>{"## Steps\n\n```mermaid\ngraph LR\nA --> B\n```\n\n```bash\nls <dir>\n```"}</DocText>);
    expect(diagram).toHaveBeenCalledWith("graph LR\nA --> B", "Steps");
    expect(container.querySelectorAll("pre")).toHaveLength(1);
    expect(container.querySelector("pre")).toHaveTextContent("ls <dir>");
  });
});

it("Contents links to every heading and marks the one pressed", async () => {
  render(<Contents headings={docHeadings("## One\n### Two")} />);
  const link = screen.getByRole("link", { name: "Two" });
  expect(link).toHaveAttribute("href", "#two");
  await userEvent.click(link);
  expect(link).toHaveAttribute("aria-current", "location");
});

describe("DiagramFrame", () => {
  const drawing = (container: HTMLElement) => container.querySelector("svg")!.parentElement!.style.transform;
  const frame = (onCopy?: () => Promise<string>) => (
    <DiagramFrame label="Upload steps" onCopy={onCopy}>
      <svg />
    </DiagramFrame>
  );

  it("zooms and moves with buttons and keys", async () => {
    const { container } = render(frame());
    await userEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(drawing(container)).toBe("translate(0px) scale(1.25)");
    const canvas = screen.getByRole("group", { name: /Upload steps/ });
    fireEvent.keyDown(canvas, { key: "ArrowRight" });
    fireEvent.keyDown(canvas, { key: "-" });
    expect(drawing(container)).toBe("translate(-40px) scale(1)");
    fireEvent.keyDown(canvas, { key: "0" });
    expect(drawing(container)).toBe("translate(0px) scale(1)");
    // This one is the browser's own zoom.
    fireEvent.keyDown(canvas, { key: "+", ctrlKey: true });
    expect(drawing(container)).toBe("translate(0px) scale(1)");
  });

  it("opens over the whole screen with one drawing, and gives focus back", async () => {
    const { container } = render(frame());
    await userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByRole("dialog", { name: "Upload steps" })).toBeInTheDocument();
    expect(container.querySelectorAll("[style*=translate] svg")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Close full screen" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Full screen" })).toHaveFocus());
  });

  it("says how copying went", async () => {
    const { rerender } = render(frame(async () => "Copied"));
    await userEvent.click(screen.getByRole("button", { name: "Copy as an image" }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    rerender(frame(() => Promise.reject(new Error("no"))));
    await userEvent.click(screen.getByRole("button", { name: "Copy as an image" }));
    expect(await screen.findByText("Couldn't copy it")).toBeInTheDocument();
  });
});
