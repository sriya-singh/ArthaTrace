import { expect, test } from 'vitest'
import { reconstruct, type Token } from '@/adapters/pdf/rows'

function token(text: string, x: number, y: number): Token {
  return { page:1, text, x, y, width:.05, height:.03, transform:[1,0,0,1,x,y] }
}
function sample(amount = '-12') {
  return [
    token('Date',.05,.1), token('Description',.3,.1), token('Amount',.75,.1),
    token('01/11/2026',.05,.2), token('Transit',.3,.202), token(amount,.75,.2),
  ]
}

test('clusters jittered baselines, orders fragments and retains source geometry', () => {
  const fragment = token('.50',.805,.201)
  const rows = reconstruct([fragment,...sample()],1,1)
  expect(rows[0].amount).toBe('-12.50')
  expect(rows[0].tokens.at(-1)).toEqual(fragment)
})
test('rejects ambiguous numeric whitespace and widely separated values', () => {
  expect(() => reconstruct(sample('12 34'),1,1)).toThrow(/transaction line/)
  expect(() => reconstruct([...sample(),token('45',.91,.2)],1,1)).toThrow(/Separated/)
})
test('repeated headers preserve duplicate payments and enforce remaining row budget', () => {
  const tokens = [...sample(), ...sample().map(t => ({...t,y:t.y+.4}))]
  expect(reconstruct(tokens,1,2)).toHaveLength(2)
  expect(() => reconstruct(tokens,1,1)).toThrow(/Row limit/)
})
test('a date or payment alone cannot be merged into a description', () => {
  for (const text of ['01/10/2026','500.00']) {
    expect(() => reconstruct([...sample(),token(text,.30,.24)],1,2)).toThrow(/continuation/)
  }
})
