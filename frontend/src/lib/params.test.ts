import { validDate, validId } from './params'

describe('validDate', () => {
  it('acceptsARealDate', () => {
    expect(validDate('2026-11-30')).toBe('2026-11-30')
    expect(validDate('2028-02-29')).toBe('2028-02-29')
  })

  it('rejectsMissingMalformedAndImpossibleDates', () => {
    expect(validDate(null)).toBeNull()
    expect(validDate('')).toBeNull()
    expect(validDate('30/11/2026')).toBeNull()
    expect(validDate('2026-11-3')).toBeNull()
    expect(validDate('2026-02-31')).toBeNull()
    expect(validDate('2027-02-29')).toBeNull()
  })
})

describe('validId', () => {
  it('acceptsAPositiveInteger', () => {
    expect(validId('42')).toBe(42)
  })

  it('rejectsEverythingElse', () => {
    for (const value of [null, '', '0', '-3', '1.5', 'abc', '1e3x']) {
      expect(validId(value)).toBeNull()
    }
  })
})
