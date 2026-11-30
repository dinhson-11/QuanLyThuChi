import { formatDate, formatNumber, formatVnd, periodTitle, weekdayLabel } from './format'

describe('formatNumber', () => {
  it.each([
    [185000, '185.000'],
    [-420000, '-420.000'],
    [0, '0'],
    [999, '999'],
    [1234567, '1.234.567'],
  ])('formats %i as %j', (n, expected) => {
    expect(formatNumber(n)).toBe(expected)
  })
})

describe('formatVnd', () => {
  it.each([
    [185000, '185.000đ'],
    [0, '0đ'],
    [-420000, '-420.000đ'],
    [1234567, '1.234.567đ'],
  ])('formats %i as %j', (n, expected) => {
    expect(formatVnd(n)).toBe(expected)
  })
})

describe('formatDate', () => {
  it('formats ISO date as dd/MM/yyyy', () => {
    expect(formatDate('2026-11-30')).toBe('30/11/2026')
    expect(formatDate('2026-01-05')).toBe('05/01/2026')
  })
})

describe('weekdayLabel', () => {
  it.each([
    ['2026-11-29', 'Chủ nhật'],
    ['2026-11-30', 'Thứ 2'],
    ['2026-12-01', 'Thứ 3'],
    ['2026-12-02', 'Thứ 4'],
    ['2026-12-03', 'Thứ 5'],
    ['2026-12-04', 'Thứ 6'],
    ['2026-12-05', 'Thứ 7'],
  ])('labels %s as %j', (iso, expected) => {
    expect(weekdayLabel(iso)).toBe(expected)
  })
})

describe('periodTitle', () => {
  it('titles a day with weekday and date', () => {
    expect(periodTitle('DAY', '2026-11-30')).toBe('Thứ 2, 30/11/2026')
  })
  it('titles a month', () => {
    expect(periodTitle('MONTH', '2026-11-30')).toBe('Tháng 11/2026')
  })
  it('does not pad the month', () => {
    expect(periodTitle('MONTH', '2026-02-10')).toBe('Tháng 2/2026')
  })
  it('titles a year', () => {
    expect(periodTitle('YEAR', '2026-11-30')).toBe('Năm 2026')
  })
})
