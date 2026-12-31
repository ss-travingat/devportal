import type { ReactNode } from "react";
import { Button, Spinner, Text } from "@/design-system";
import styles from "./page.module.css";

/** The width and edges every page shares. */
export function Page({ children }: { children: ReactNode }) {
  return <div className={styles.page}>{children}</div>;
}

/** The one heading of a page: its name, one short line if it helps, and its main action. */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <Text variant="h5" as="h1">
          {title}
        </Text>
        {description && (
          <Text variant="text-sm" color="color-white-400">
            {description}
          </Text>
        )}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.notice}>
      <div className={styles.noticeText}>
        <Text variant="text-md" weight="medium" align="center">
          {title}
        </Text>
        {children && (
          <Text variant="text-sm" color="color-white-400" align="center">
            {children}
          </Text>
        )}
      </div>
      {action}
    </div>
  );
}

/** Nothing to show: says why, and what to do next if there is something. */
export const EmptyState = Notice;

/** Loading failed. Always offers another try. */
export function ErrorState({ title, onRetry, retrying = false }: { title: string; onRetry: () => void; retrying?: boolean }) {
  return (
    <div role="alert">
      <Notice
        title={title}
        action={<Button label="Try again" size="sm" variant="secondary" onPress={onRetry} disabled={retrying} />}
      >
        Check your connection and try again.
      </Notice>
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className={styles.loading} role="status">
      <Spinner size={24} color="color-white-400" />
      <Text variant="text-sm" color="color-white-400">
        {label}
      </Text>
    </div>
  );
}
