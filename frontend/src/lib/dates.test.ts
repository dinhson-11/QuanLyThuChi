import { rangeOf, shiftDate, todayIso } from './dates'

describe('todayIso', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('todayUsesLocalDateNotUtc', () => {
    vi.useFakeTimers()
    // 17:30 UTC on 29/11 is 00:30 on 30/11 in Vietnam (UTC+7)
    vi.setSystemTime(new Date('2026-11-29T17:30:00Z'))
    expect(todayIso()).toBe('2026-11-30')
  })
})

describe('shiftDate', () => {
  it('shifts a day', () => {
    expect(shiftDate('DAY', '2026-11-30', 1)).toBe('2026-12-01')
    expect(shiftDate('DAY', '2026-03-01', -1)).toBe('2026-02-28')
  })

  it('shifts a month to the first day of the month', () => {
    expect(shiftDate('MONTH', '2026-01-31', 1)).toBe('2026-02-01')
    expect(shiftDate('MONTH', '2026-01-15', -1)).toBe('2025-12-01')
    expect(shiftDate('MONTH', '2026-11-30', 0)).toBe('2026-11-01')
  })

  it('shifts a year to the first day of the year', () => {
    expect(shiftDate('YEAR', '2026-11-30', -1)).toBe('2025-01-01')
    expect(shiftDate('YEAR', '2026-11-30', 1)).toBe('2027-01-01')
  })
})

describe('rangeOf', () => {
  it('returns the single day for DAY', () => {
    expect(rangeOf('DAY', '2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-11-30' })
  })

  it('returns the whole month for MONTH', () => {
    expect(rangeOf('MONTH', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(rangeOf('MONTH', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(rangeOf('MONTH', '2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('returns the whole year for YEAR', () => {
    expect(rangeOf('YEAR', '2026-06-15')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  })
})
