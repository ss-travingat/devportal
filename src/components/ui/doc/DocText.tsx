import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import ReactMarkdown, { type ExtraProps } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import styles from "./DocText.module.css";
import { idMaker } from "./headings";

type Node = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: Node[] };

const textOf = (node: Node): string => node.value ?? (node.children ?? []).map(textOf).join("");

/** Gives the headings their ids, the same ones docHeadings() lists, and tells each block of code which heading it is under. */
function headingIds() {
  return (tree: Node) => {
    const id = idMaker();
    let under = "";
    const visit = (node: Node) => {
      if (/^h[1-6]$/.test(node.tagName ?? "")) {
        under = textOf(node);
        node.properties = { ...node.properties, id: id(under) };
      } else if (node.tagName === "pre") node.properties = { ...node.properties, under };
      else node.children?.forEach(visit);
    };
    visit(tree);
  };
}

function DocLink({ href = "", children }: { href?: string; children?: ReactNode }) {
  if (href.startsWith("#")) return <a href={href}>{children}</a>;
  if (href.startsWith("/") && !href.startsWith("//")) return <Link href={href}>{children}</Link>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/**
 * A Markdown text in the design system's type: the tech docs, and the entries of the changelog.
 *
 * Authors may write HTML in it. It is cleaned before it is shown, so it can't run scripts.
 */
export function DocText({ children, diagram }: { children: string; /** Draws a ```mermaid block, given the heading it is under. Without it the block shows as code. */ diagram?: (code: string, under: string) => ReactNode }) {
  return (
    <div className={styles.doc}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // The ids come last: cleaning would put "user-content-" before them.
        rehypePlugins={[rehypeRaw, rehypeSanitize, headingIds]}
        components={{
          a: ({ href, children: words }) => <DocLink href={href}>{words}</DocLink>,
          // Wide tables and long commands scroll on their own, with the keyboard too.
          table: ({ children: rows }) => (
            <div className={styles.table} role="region" aria-label="Table" tabIndex={0}>
              <table>{rows}</table>
            </div>
          ),
          pre: ({ node, children: code }: ComponentPropsWithoutRef<"pre"> & ExtraProps) => {
            const block = node?.children[0] as Node | undefined;
            const language = String(block?.properties?.className ?? "");
            if (diagram && block && language === "language-mermaid") return diagram(textOf(block).trimEnd(), String(node?.properties.under ?? ""));
            return <pre tabIndex={0}>{code}</pre>;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
