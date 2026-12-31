"use client";

import { ArrowUpRight, LogOut, Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FocusEvent, type ReactNode } from "react";
import { SidePanel } from "@/components/ui";
import { IconButton, Logo, Text } from "@/design-system";
import { setSidebarCollapsed, useSidebarCollapsed } from "@/lib/sidebar";
import { signOut } from "@/lib/sign-out";
import { useAdminSession } from "@/lib/use-admin-session";
import { currentHref, NAV, type NavLink } from "./nav";
import styles from "./shell.module.css";

/** Around every page: the frame, or on the login page nothing. */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login" || pathname === "/signin") return children;
  return <Frame pathname={pathname}>{children}</Frame>;
}

/** The sidebar, or on smaller screens a top bar with the same links in a menu. The same as in admin. */
export function Frame({ children, pathname }: { children: ReactNode; /** Left out while it isn't known yet. */ pathname?: string }) {
  const collapsed = useSidebarCollapsed();
  // Collapsed, but shown in full over the page while the pointer or the keyboard is on it.
  const [peeking, setPeeking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <a href="#content" className={`ds ${styles.skip}`}>
        Skip to content
      </a>
      <aside
        className={`ds ${styles.sidebar}`}
        data-peeking={collapsed && peeking}
        onMouseEnter={() => setPeeking(true)}
        onMouseLeave={() => setPeeking(false)}
        onFocus={(e: FocusEvent) => e.target.matches(":focus-visible") && setPeeking(true)}
        onBlur={(e: FocusEvent) => !e.currentTarget.contains(e.relatedTarget) && setPeeking(false)}
      >
        <div className={styles.drawer}>
          <div className={styles.drawerTop}>
            <Home />
            <span className={styles.toggle}>
              <IconButton
                label={collapsed ? "Keep sidebar open" : "Collapse sidebar"}
                size="sm"
                variant="ghost"
                icon={<SidebarIcon />}
                onPress={() => {
                  setSidebarCollapsed(!collapsed);
                  // The pointer is still on it. It opens again once the pointer has left and come back.
                  setPeeking(false);
                }}
              />
            </span>
          </div>
          <Navigation pathname={pathname} />
        </div>
      </aside>
      {/* Dims the page while the sidebar lies over it. A tap closes it, where there is no pointer to move away. */}
      <div className={`ds ${styles.dim}`} data-shown={collapsed && peeking} data-testid="page-dim" aria-hidden onClick={() => setPeeking(false)} />
      <header className={`ds ${styles.topBar}`}>
        <Home />
        <IconButton label="Open menu" size="md" variant="ghost" icon={<MenuIcon size={22} />} onPress={() => setMenuOpen(true)} />
      </header>
      <div className="ds">
        <SidePanel open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
          <Navigation pathname={pathname} onNavigate={() => setMenuOpen(false)} />
        </SidePanel>
      </div>
      {/* Not "ds": pages that are not rebuilt yet keep their own look. */}
      <main id="content" tabIndex={-1} className={styles.content}>
        {children}
      </main>
    </div>
  );
}

/** A panel with a list in it. Neither the design system nor Lucide has one. */
function SidebarIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <rect x={3} y={3} width={18} height={18} rx={4} />
      <path d="M11 3v18M6.5 8H7.5M6.5 12H7.5M6.5 16H7.5" />
    </svg>
  );
}

function Home() {
  return (
    <Link href="/" className={styles.home}>
      <Logo kind="wordmark" height={22} label="Travingat devportal home" />
    </Link>
  );
}

function Navigation({ pathname, onNavigate }: { pathname?: string; onNavigate?: () => void }) {
  const account = useAdminSession().data?.account;
  const current = pathname === undefined ? undefined : currentHref(pathname);

  return (
    <div className={styles.navigation}>
      <nav aria-label="Main" className={styles.groups}>
        {NAV.map((group, i) => (
          <div key={group.label ?? i} role="group" aria-label={group.label} className={styles.group}>
            {group.label && (
              <div className={styles.groupLabel} aria-hidden>
                {group.label}
              </div>
            )}
            {group.links.map((link) => (
              <NavItem key={link.href} link={link} current={link.href === current} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
      </nav>
      <div className={styles.account}>
        {account && (
          <div className={styles.user} data-testid="signed-in" title={account.email}>
            <span className={styles.initial} aria-hidden>
              {[...(account.name || account.email).trim()][0]?.toUpperCase()}
            </span>
            <div className={styles.who}>
              <Text variant="text-sm" weight="medium" lines={1}>
                {account.name || account.email}
              </Text>
              <Text variant="text-xs" color="color-white-400">
                {account.is_super_admin ? "Super admin" : "Admin"}
              </Text>
            </div>
          </div>
        )}
        <button type="button" className={`${styles.link} ${styles.signOut}`} onClick={() => signOut()}>
          <LogOut size={18} aria-hidden />
          <span className={styles.label}>Sign out</span>
        </button>
      </div>
    </div>
  );
}

function NavItem({ link, current, onNavigate }: { link: NavLink; current: boolean; onNavigate?: () => void }) {
  const Icon = link.icon;
  if (link.external)
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={styles.link}>
        <Icon size={18} aria-hidden />
        <span className={styles.label}>{link.label}</span>
        <ArrowUpRight size={14} className={styles.away} aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    );
  return (
    <Link href={link.href} className={styles.link} aria-current={current ? "page" : undefined} onClick={onNavigate}>
      <Icon size={18} aria-hidden />
      <span className={styles.label}>{link.label}</span>
    </Link>
  );
}
