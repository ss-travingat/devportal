import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist_Mono } from "next/font/google";
import AppShell, { Frame } from "@/components/shell/AppShell";
import Providers from "@/components/Providers";
import { SIDEBAR_INIT_SCRIPT } from "@/lib/sidebar-config";
import { inter, interDisplay } from "@/assets/fonts/inter";
import "./globals.css";
// The design system's theme. It changes nothing outside className="ds".
import "@/design-system/theme.scoped.css";
import "@/components/ui/ds.css";

// Only for code, commit numbers and file IDs: the design system has no fixed-width font.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Devportal",
  description: "Travingat's media pipeline, services and technical documentation.",
  // Internal tool: keep every page (including /login) out of search results.
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistMono.variable} ${inter.variable} ${interDisplay.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>
          {/* On pages like /tech-docs/[slug] the address is only known once the page is asked for. Until then the frame
              shows without marking a link. */}
          <Suspense fallback={<Frame>{children}</Frame>}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
