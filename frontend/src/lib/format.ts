import { parseIso, type Period } from './dates'

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

/** Integer with dot thousands separators, no currency suffix: `-420000` -> `-420.000`. */
export function formatNumber(n: number): string {
  const digits = String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.')
  return n < 0 ? `-${digits}` : digits
}

/** `185000` -> `185.000đ`. Hand-rolled because `Intl` emits `₫` with a space. */
export function formatVnd(n: number): string {
  return `${formatNumber(n)}đ`
}

/** `2026-11-30` -> `30/11/2026`. */
export function formatDate(iso: string): string {
  const { year, month, day } = parseIso(iso)
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`
}

/** `2026-11-30` -> `Thứ 2`, `2026-11-29` -> `Chủ nhật`. */
export function weekdayLabel(iso: string): string {
  const { year, month, day } = parseIso(iso)
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

export function periodTitle(p: Period, iso: string): string {
  const { year, month } = parseIso(iso)
  switch (p) {
    case 'DAY':
      return `${weekdayLabel(iso)}, ${formatDate(iso)}`
    case 'MONTH':
      return `Tháng ${month}/${year}`
    case 'YEAR':
      return `Năm ${year}`
  }
}
