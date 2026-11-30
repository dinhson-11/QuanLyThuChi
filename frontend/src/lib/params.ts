import { parseIso, shiftDate } from './dates'

const MIN_YEAR = 1900
const MAX_YEAR = 2100

/** A real calendar date in `yyyy-MM-dd` form, else `null` (`2026-02-31` rolls over, so it does not round-trip). */
export function validDate(value: string | null): string | null {
  return value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && shiftDate('DAY', value, 0) === value ? value : null
}

/**
 * A real date whose year is one somebody means (1900-2100), else `null`. A date field being typed into reports every
 * partial year (`0002-11-28`, `0202-11-28`, ...) on the way to the real one; those are not dates to act on.
 */
export function plausibleDate(value: string | null): string | null {
  const date = validDate(value)
  if (date === null) {
    return null
  }
  const { year } = parseIso(date)
  return year >= MIN_YEAR && year <= MAX_YEAR ? date : null
}

/** A positive integer id, else `null`. */
export function validId(value: string | null): number | null {
  const id = Number(value)
  return value !== null && Number.isInteger(id) && id > 0 ? id : null
}
