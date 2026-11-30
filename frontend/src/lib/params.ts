import { shiftDate } from './dates'

/** A real calendar date in `yyyy-MM-dd` form, else `null` (`2026-02-31` rolls over, so it does not round-trip). */
export function validDate(value: string | null): string | null {
  return value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && shiftDate('DAY', value, 0) === value ? value : null
}

/** A positive integer id, else `null`. */
export function validId(value: string | null): number | null {
  const id = Number(value)
  return value !== null && Number.isInteger(id) && id > 0 ? id : null
}
