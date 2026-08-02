/** Small, pure text-formatting helpers shared across console screens. */

/** "category_violation" -> "Category violation" */
export function humanize(slug: string): string {
  const spaced = slug.replace(/[_-]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Truncate a long id/hash to "abcd1234…wxyz" for scan-reading, full value in `title`. */
export function truncateMiddle(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** ISO timestamp -> "3m ago" / "in 2h", clamped to whole units. */
export function relativeTime(iso: string, now = Date.now()): string {
  const deltaSeconds = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(deltaSeconds);
  for (const [unit, secondsInUnit] of RELATIVE_UNITS) {
    if (abs >= secondsInUnit || unit === "second") {
      const value = Math.round(deltaSeconds / secondsInUnit);
      return rtf.format(value, unit);
    }
  }
  return "just now";
}

/** ISO timestamp -> "Aug 2, 2026, 4:05:12 PM" for title attributes / evidence views. */
export function absoluteTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}
