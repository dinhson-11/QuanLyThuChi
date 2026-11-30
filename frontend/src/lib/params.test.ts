import { plausibleDate, validDate, validId } from './params'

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

describe('plausibleDate', () => {
  it('acceptsARealDateWithinTheSupportedYears', () => {
    expect(plausibleDate('2026-11-30')).toBe('2026-11-30')
    expect(plausibleDate('1900-01-01')).toBe('1900-01-01')
    expect(plausibleDate('2100-12-31')).toBe('2100-12-31')
  })

  it('rejectsTheHalfTypedYearsAChromeDateFieldReportsWhileTyping', () => {
    for (const value of ['0002-11-28', '0020-11-28', '0202-11-28', '1899-12-31', '2101-01-01']) {
      expect(plausibleDate(value)).toBeNull()
    }
  })

  it('rejectsMissingMalformedAndImpossibleDates', () => {
    for (const value of [null, '', '30/11/2026', '2026-02-31']) {
      expect(plausibleDate(value)).toBeNull()
    }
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
