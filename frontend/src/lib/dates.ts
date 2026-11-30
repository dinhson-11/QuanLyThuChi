export type Period = 'DAY' | 'MONTH' | 'YEAR'

/** Dates are plain `yyyy-MM-dd` strings; all calendar math runs in UTC so the machine's zone never shifts a day. */

export function parseIso(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split('-').map(Number)
  return { year, month, day }
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0')
}

function toIso(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

function fromUtc(ms: number): string {
  const d = new Date(ms)
  return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** Today's date in the local time zone (never `toISOString()`, which is UTC). */
export function todayIso(): string {
  const now = new Date()
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

/** Moves by `delta` periods. MONTH and YEAR land on the first day of the target period. */
export function shiftDate(p: Period, iso: string, delta: number): string {
  const { year, month, day } = parseIso(iso)
  switch (p) {
    case 'DAY':
      return fromUtc(Date.UTC(year, month - 1, day + delta))
    case 'MONTH':
      return fromUtc(Date.UTC(year, month - 1 + delta, 1))
    case 'YEAR':
      return toIso(year + delta, 1, 1)
  }
}

/** Inclusive first and last day of the period containing `iso`. */
export function rangeOf(p: Period, iso: string): { from: string; to: string } {
  const { year, month } = parseIso(iso)
  switch (p) {
    case 'DAY':
      return { from: iso, to: iso }
    case 'MONTH':
      return { from: toIso(year, month, 1), to: fromUtc(Date.UTC(year, month, 0)) }
    case 'YEAR':
      return { from: toIso(year, 1, 1), to: toIso(year, 12, 31) }
  }
}
