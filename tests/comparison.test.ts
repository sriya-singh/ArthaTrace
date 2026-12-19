import {test,expect} from 'vitest'
import {impactLabel,balanceLabel,changeLabel} from '@/features/import/comparison'

test('F10 comparison explains the direction for both income and spending',()=>{
  expect(impactLabel(30000,true)).toBe('₹300.00 more income')
  expect(impactLabel(-30000,true)).toBe('₹300.00 less income')
  expect(impactLabel(20000,false)).toBe('₹200.00 less spent')
  expect(impactLabel(-20000,false)).toBe('₹200.00 more spent')
  expect(impactLabel(null,false)).toBe('No comparison')
  expect(impactLabel(0,false)).toBe('No change')
})
test('F10 distinguishes a shrinking deficit from a surplus and breaking even',()=>{
  expect(changeLabel(-50000,-20000,30000)).toBe('Deficit shrank by ₹300.00')
  expect(balanceLabel(-20000)).toBe('₹200.00 deficit')
  expect(changeLabel(-20000,-50000,-30000)).toBe('Deficit grew by ₹300.00')
  expect(changeLabel(-20000,50000,70000)).toBe('Moved from a ₹200.00 deficit to a ₹500.00 surplus')
  expect(changeLabel(50000,-20000,-70000)).toContain('to a ₹200.00 deficit')
  expect(balanceLabel(0)).toBe('Broke even')
})
