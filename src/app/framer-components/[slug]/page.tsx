import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComponentPreview } from "@/components/framer/ComponentPreview";
import { FRAMER_COMPONENTS, getFramerComponent } from "@/lib/framer-components";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => FRAMER_COMPONENTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${getFramerComponent((await params).slug)?.title ?? "Framer components"} - Devportal` };
}

async function Content({ params }: Props) {
  const component = getFramerComponent((await params).slug);
  if (!component) notFound();
  return <ComponentPreview component={component} />;
}

export default function FramerComponentPage({ params }: Props) {
  return (
    <Suspense>
      <Content params={params} />
    </Suspense>
  );
}
