const IST = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The one way devportal writes a time: "24 Dec 2026, 01:55 IST", wherever the reader is. "" without a date. */
export function dateTime(raw: string | number | null | undefined): string {
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const part = Object.fromEntries(IST.formatToParts(date).map(({ type, value }) => [type, value]));
  // Browsers don't agree on "Sep" or "Sept".
  return `${part.day} ${part.month.slice(0, 3)} ${part.year}, ${part.hour}:${part.minute} IST`;
}
