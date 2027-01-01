import {
  Activity,
  BookOpen,
  Calculator,
  Component,
  Cpu,
  CreditCard,
  Gauge,
  History,
  House,
  ImageUp,
  Palette,
  Scale,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavLink {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Another site, opened in a new tab. */
  external?: boolean;
}

export interface NavGroup {
  label?: string;
  links: NavLink[];
}

export const NAV: NavGroup[] = [
  { links: [{ label: "Home", href: "/", icon: House }] },
  {
    label: "Media",
    links: [
      { label: "Media engine", href: "/media-engine", icon: Cpu },
      { label: "Asset uploads", href: "/media-portal", icon: ImageUp },
      { label: "Photo moderation", href: "/media-moderation", icon: ShieldCheck },
    ],
  },
  {
    label: "Docs",
    links: [
      { label: "Tech docs", href: "/tech-docs", icon: BookOpen },
      { label: "Changelog", href: "/changelog", icon: History },
      { label: "Terms and privacy", href: "/policies", icon: Scale },
    ],
  },
  {
    label: "Tools",
    links: [
      { label: "Services", href: "/service-payments", icon: CreditCard },
      { label: "Revenue and costs", href: "/revenue-costs", icon: Calculator },
      { label: "Framer components", href: "/framer-components", icon: Component },
    ],
  },
  {
    label: "Links",
    links: [
      { label: "System status", href: "https://status.travingat.com", icon: Activity, external: true },
      { label: "Grafana", href: "https://grafana.travingat.com", icon: Gauge, external: true },
      {
        label: "Design system",
        href: process.env.NEXT_PUBLIC_DESIGN_SYSTEM_URL || "https://design.travingat.com",
        icon: Palette,
        external: true,
      },
      { label: "Admin", href: "https://admin.travingat.com", icon: Users, external: true },
    ],
  },
];

/** The link of the page that is open, also for the pages inside it, such as one document. */
export const currentHref = (pathname: string): string | undefined =>
  NAV.flatMap((group) => group.links).find(
    ({ href, external }) => !external && (pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))),
  )?.href;
