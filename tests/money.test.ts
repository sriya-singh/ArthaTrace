import { expect, test } from 'vitest'
import { parsePaise } from '@/domain/money/parse'

test.each([['₹1,23,456.78',12345678], ['500 DR',-50000], ['+0.1',10], ['-0.01',-1], ['0 CR',0]] as const)(
  'parses %s', (value, expected) => expect(parsePaise(value)).toBe(expected)
)
test.each(['', '1e3', '1,23', '1.234', '-1 CR', '90071992547409.92'])(
  'rejects %s', value => expect(() => parsePaise(value)).toThrow()
)
