import { Decimal } from 'decimal.js'

const inr = /^([+-]?)₹?\s*(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(\.\d{1,2})?(?:\s*(DR|CR))?$/i

export function parsePaise(input: string): number {
  const match = inr.exec(input.trim())
  if (!match || (match[1] && match[4])) throw new Error('Invalid INR amount')
  const [, sign, whole, fraction = '', direction] = match
  const value = new Decimal(whole.replaceAll(',', '') + fraction).times(100)
  if (value.gt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Amount exceeds safe range')
  return value.isZero() ? 0 : value.toNumber() * (sign === '-' || direction?.toUpperCase() === 'DR' ? -1 : 1)
}
