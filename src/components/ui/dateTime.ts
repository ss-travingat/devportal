const IST = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A day without a time, as in a document's "updatedAt": "2026-12-24" becomes "24 Dec 2026". Anything else stays as it is. */
export function dateOnly(raw: string): string {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw) ?? [];
  return MONTHS[Number(m) - 1] ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : raw;
}

/** The one way devportal writes a time: "24 Dec 2026, 01:55 IST", wherever the reader is. "" without a date. */
export function dateTime(raw: string | number | null | undefined): string {
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const part = Object.fromEntries(IST.formatToParts(date).map(({ type, value }) => [type, value]));
  // Browsers don't agree on "Sep" or "Sept".
  return `${part.day} ${part.month.slice(0, 3)} ${part.year}, ${part.hour}:${part.minute} IST`;
}
