import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Diagram } from "@/components/docs/Diagram";
import { DocLayout } from "@/components/docs/DocLayout";
import { DocumentList } from "@/components/docs/DocumentList";
import { dateOnly } from "@/components/ui/dateTime";
import { DocText } from "@/components/ui/doc/DocText";
import { docHeadings } from "@/components/ui/doc/headings";
import { Text } from "@/design-system";
import { docMeta, loadDocs } from "@/lib/docs";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => loadDocs().map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const doc = loadDocs().find((d) => d.slug === slug);
  return { title: `${doc?.title ?? "Not found"} - Devportal` };
}

async function Doc({ params }: Props) {
  const { slug } = await params;
  const docs = loadDocs();
  const index = docs.findIndex((doc) => doc.slug === slug);
  const doc = docs[index];
  if (!doc) notFound();
  const link = (label: string, to?: (typeof docs)[number]) => to && { href: `/tech-docs/${to.slug}`, label, title: to.title };

  return (
    <DocLayout
      back={{ href: "/tech-docs", label: "All tech docs" }}
      title={doc.title}
      description={doc.description}
      details={
        <Text variant="text-sm" color="color-white-400">
          {[doc.updatedAt && `Updated ${dateOnly(doc.updatedAt)}`, `By ${doc.author}`].filter(Boolean).join(". ")}
        </Text>
      }
      headings={docHeadings(doc.content).filter(({ level }) => level === 2 || level === 3)}
      beside={<DocumentList docs={docs.map(docMeta)} open={slug} />}
      previous={link("Previous", docs[index - 1])}
      next={link("Next", docs[index + 1])}
    >
      <DocText diagram={(code, under) => <Diagram code={code} under={under} />}>{doc.content}</DocText>
    </DocLayout>
  );
}

export default function TechDocPage({ params }: Props) {
  return (
    <Suspense>
      <Doc params={params} />
    </Suspense>
  );
}
