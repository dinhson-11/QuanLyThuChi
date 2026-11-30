import { parseAmount, parseOptionalAmount } from './parseAmount'

describe('parseAmount', () => {
  it.each([
    ['45k', 45000],
    ['45K', 45000],
    ['45000', 45000],
    ['45.000', 45000],
    ['1,200,000', 1200000],
    ['1tr', 1000000],
    ['1TR', 1000000],
    ['1tr2', 1200000],
    ['1tr25', 1250000],
    ['1tr250', 1250000],
    ['2tr5', 2500000],
    ['1,5tr', 1500000],
    ['1.5tr', 1500000],
    ['5k5', 5500],
    ['1.200.000', 1200000],
    ['45', 45],
    [' 45k ', 45000],
    ['1000000000000', 1000000000000],
  ])('parses %j as %i', (input, value) => {
    expect(parseAmount(input)).toEqual({ ok: true, value })
  })

  it.each([
    ['', 'Nhập số tiền'],
    ['   ', 'Nhập số tiền'],
    ['abc', 'Không hiểu số tiền'],
    ['1,5', 'Không hiểu số tiền'],
    ['1.2345k', 'Không hiểu số tiền'],
    ['1.200,000', 'Không hiểu số tiền'],
    ['1tr2.5', 'Không hiểu số tiền'],
    ['1.5tr5', 'Không hiểu số tiền'],
    ['0', 'Số tiền phải lớn hơn 0'],
    ['0k', 'Số tiền phải lớn hơn 0'],
    ['1000000000001', 'Số tiền tối đa 1.000.000.000.000đ'],
    ['99999999999999999999', 'Số tiền tối đa 1.000.000.000.000đ'],
  ])('rejects %j with %j', (input, error) => {
    expect(parseAmount(input)).toEqual({ ok: false, error })
  })
})

describe('parseOptionalAmount', () => {
  it.each(['', '   '])('reads blank %j as not set', (input) => {
    expect(parseOptionalAmount(input)).toEqual({ ok: true, value: null })
  })

  it('parses a filled value like parseAmount', () => {
    expect(parseOptionalAmount('200k')).toEqual({ ok: true, value: 200000 })
    expect(parseOptionalAmount('200.000')).toEqual({ ok: true, value: 200000 })
  })

  it('rejects what parseAmount rejects', () => {
    expect(parseOptionalAmount('abc')).toEqual({ ok: false, error: 'Không hiểu số tiền' })
    expect(parseOptionalAmount('0')).toEqual({ ok: false, error: 'Số tiền phải lớn hơn 0' })
  })
})
