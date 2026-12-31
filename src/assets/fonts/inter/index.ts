import localFont from "next/font/local";

/*
 * The design system's fonts, in the weights its theme uses. Not preloaded: that would fetch
 * all eight files on every page, and most pages need three.
 * The files are the ones admin serves from public/web/.
 */
export const inter = localFont({
  variable: "--font-inter",
  preload: false,
  src: [
    { path: "./Inter-Regular.woff2", weight: "400", style: "normal" },
    { path: "./Inter-Italic.woff2", weight: "400", style: "italic" },
    { path: "./Inter-Medium.woff2", weight: "500", style: "normal" },
    { path: "./Inter-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./Inter-Bold.woff2", weight: "700", style: "normal" },
  ],
});

export const interDisplay = localFont({
  variable: "--font-inter-display",
  preload: false,
  src: [
    { path: "./InterDisplay-Medium.woff2", weight: "500", style: "normal" },
    { path: "./InterDisplay-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./InterDisplay-Bold.woff2", weight: "700", style: "normal" },
  ],
});
