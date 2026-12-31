import { Component } from "lucide-react";
import type { Metadata } from "next";
import { LinkList, LinkRow, Page, PageHeader } from "@/components/ui";
import { FRAMER_COMPONENTS } from "@/lib/framer-components";

export const metadata: Metadata = { title: "Framer components - Devportal" };

export default function FramerComponentsPage() {
  return (
    <div className="ds">
      <Page>
        <PageHeader title="Framer components" description="The code components on our Framer site. Open one to try it, and to download its file for Framer." />
        <LinkList>
          {FRAMER_COMPONENTS.map(({ slug, title, description }) => (
            <LinkRow key={slug} href={`/framer-components/${slug}`} icon={Component} title={title} what={description} />
          ))}
        </LinkList>
      </Page>
    </div>
  );
}
