import {expect,test} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {RecurringChange,recurringChange} from '@/features/import/RecurringChange'

test('F11 explains direction and financial impact for debits and credits',()=>{
  expect(recurringChange(19900n,24900n,false)).toEqual({text:'Paid ₹50.00 more (25.13%)',tone:'loss'})
  expect(recurringChange(20000n,15000n,false)).toEqual({text:'Paid ₹50.00 less (25.00%)',tone:'gain'})
  expect(recurringChange(20000n,15000n,true)).toEqual({text:'Received ₹50.00 less (25.00%)',tone:'loss'})
  expect(recurringChange(0n,5000n,true)).toEqual({text:'Received ₹50.00 more',tone:'gain'})
  expect(recurringChange(10000n,10000n,false).text).toBe('No change')
  expect(recurringChange(20001n,20002n,true).text).toContain('under 0.01%')
})

test('F11 month comparisons handle year boundaries, gaps, partial coverage and unsafe totals',()=>{
  const render=(before?:bigint,after?:bigint)=>renderToStaticMarkup(
    <RecurringChange before={before} after={after} credit month="2026-01" complete={false}/>)
  expect(render(100n,150n)).toContain('Dec 2025 ₹1.00 → Jan 2026 ₹1.50')
  expect(render(100n,150n)).toContain('Partial coverage')
  expect(render(100n)).toContain('No credit recorded in Jan 2026')
  expect(render(undefined,100n)).toContain('No credit recorded in Dec 2025')
  expect(render(100n,9007199254740992n)).toContain('unavailable')
})
