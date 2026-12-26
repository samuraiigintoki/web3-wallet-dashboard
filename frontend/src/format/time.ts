/**
 * Human-readable timestamps for on-screen dates, keeping the machine-readable
 * ISO value in a `title` where the original matters.
 */
const formatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})

/** Formats an ISO timestamp as e.g. "26 Dec 2026, 8:52 PM UTC". */
export function formatTimestamp(iso: string): string {
  const parsed = new Date(iso)

  if (Number.isNaN(parsed.getTime())) {
    return iso
  }

  return `${formatter.format(parsed).replace(',', '')} UTC`
}
