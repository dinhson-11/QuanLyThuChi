export type ParseAmountResult = { ok: true; value: number } | { ok: false; error: string }

const MAX_AMOUNT = 1_000_000_000_000n
const UNITS: Record<string, bigint> = { k: 1_000n, tr: 1_000_000n }

const WITH_UNIT = /^(\d+)(?:[.,](\d+))?(k|tr)(\d*)$/
const PLAIN = /^\d+$/
const DOT_GROUPED = /^\d{1,3}(\.\d{3})+$/
const COMMA_GROUPED = /^\d{1,3}(,\d{3})+$/

const UNREADABLE: ParseAmountResult = { ok: false, error: 'Không hiểu số tiền' }

/**
 * Parses shorthand money input into whole VND using BigInt, so large values stay exact and
 * fractions that are not a whole number of dong (`1.2345k`) are rejected instead of rounded.
 */
export function parseAmount(input: string): ParseAmountResult {
  const text = input.toLowerCase().replace(/\s+/g, '')
  if (text === '') return { ok: false, error: 'Nhập số tiền' }

  let value: bigint
  const withUnit = WITH_UNIT.exec(text)
  if (withUnit) {
    const [, whole, fractionBeforeUnit, unit, fractionAfterUnit] = withUnit
    if (fractionBeforeUnit !== undefined && fractionAfterUnit !== '') return UNREADABLE
    const fraction = fractionBeforeUnit ?? fractionAfterUnit
    const scale = 10n ** BigInt(fraction.length)
    const numerator = (BigInt(whole) * scale + BigInt(fraction || '0')) * UNITS[unit]
    if (numerator % scale !== 0n) return UNREADABLE
    value = numerator / scale
  } else if (PLAIN.test(text)) {
    value = BigInt(text)
  } else if (DOT_GROUPED.test(text)) {
    value = BigInt(text.replaceAll('.', ''))
  } else if (COMMA_GROUPED.test(text)) {
    value = BigInt(text.replaceAll(',', ''))
  } else {
    return UNREADABLE
  }

  if (value <= 0n) return { ok: false, error: 'Số tiền phải lớn hơn 0' }
  if (value > MAX_AMOUNT) return { ok: false, error: 'Số tiền tối đa 1.000.000.000.000đ' }
  return { ok: true, value: Number(value) }
}

export type ParseOptionalAmountResult = { ok: true; value: number | null } | { ok: false; error: string }

/** For limits that may be left unset: blank text means "not set" (`null`), anything else must be a valid amount. */
export function parseOptionalAmount(input: string): ParseOptionalAmountResult {
  return input.trim() === '' ? { ok: true, value: null } : parseAmount(input)
}
