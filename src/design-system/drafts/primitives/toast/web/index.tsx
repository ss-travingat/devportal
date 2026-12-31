import styles from './toast.module.css';

export type ToastProps = {
  /** error: a red ×. warning: an amber !. success: a green tick. */
  kind?: 'error' | 'warning' | 'success';
  /** The first line, such as "Link copied". */
  title: string;
  /** A grey line under it with more detail. */
  message?: string;
  /** A picture instead of the coloured circle. */
  pictureSrc?: string;
  /** Words to press, such as "Join waitlist": right after the title, or under the message when there is one. */
  actionLabel?: string;
  /** Called when the action is pressed. */
  onAction?: () => void;
  /** Called when × is pressed. Without it there is no ×. */
  onClose?: () => void;
  /** phone: at most 344 px wide, smaller words. desktop: at most 400 px wide. */
  layout?: 'phone' | 'desktop';
};

const icons = {
  error: <path d="M18 6L6 18M6 6l12 12" />,
  warning: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </>
  ),
  success: <polyline points="20 6 9 17 4 12" />,
};

export function Toast({ kind = 'success', title, message, pictureSrc, actionLabel, onAction, onClose, layout = 'phone' }: ToastProps) {
  const action = actionLabel && onAction && (
    <button type="button" className={styles.action} onClick={onAction}>
      {actionLabel}
    </button>
  );
  return (
    // Problems are announced at once; good news waits its turn.
    <div role={kind === 'success' ? 'status' : 'alert'} className={`${styles.toast} ${styles[layout]}`}>
      {pictureSrc ? (
        <img src={pictureSrc} alt="" className={styles.picture} />
      ) : (
        <span className={`${styles.circle} ${styles[kind]}`} aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {icons[kind]}
          </svg>
        </span>
      )}
      <div className={styles.text}>
        <p className={styles.title}>
          {title}
          {!message && action && <> {action}</>}
        </p>
        {message && <p className={styles.message}>{message}</p>}
        {message && action && <p className={styles.under}>{action}</p>}
      </div>
      {onClose && (
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
