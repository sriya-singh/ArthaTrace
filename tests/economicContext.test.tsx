import {expect,test} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {historicalMatch,india,reviewedReleases} from '@/domain/economicContext'
import {releases} from '@/content/releases'
import {PublicContext,benchmarks} from '@/features/import/EconomicPage'

test('F13 missing or unreviewed releases render no public claims',()=>{
  const html=renderToStaticMarkup(<PublicContext records={[]}/>)
  expect(html).toContain('No reviewed releases')
  expect(html).not.toMatch(/href=|%|comparison/i)
  expect(reviewedReleases([null,{},false])).toEqual([])
})

test('F13 only accepts reviewed MoSPI releases with valid source details',()=>{
  expect(india(releases).map(e=>[e.period,e.current,e.prior])).toEqual([['2026-08',482,445],['2026-06',438,393],['2026-04',348,340],['2024-08',365,360]])
  const current=india(releases)[0]
  for(const bad of [
    {source:''},{source:'http://mospi.gov.in/release.pdf'},{source:'https://mospi.gov.in/'},
    {source:'https://mospi.gov.in.example.org/sites/default/files/press_release/release.pdf'},
    {source:'javascript:alert(1)'},{source:current.source+'?q=extra'},{unit:'INR'},{current:4820},
    {topic:'rates'},{direction:'down'},{reviewed:'2026-01-01'},{published:'2026-09-31'},
    {published:'2026-07-01'},{excerpt:''},{location:''},{difference:''},{limitation:''}
  ]) expect(reviewedReleases([{...current,...bad}])).toEqual([])
})

test('F13 suppresses unsupported analogies and chooses the most recent comparable episode',()=>{
  const [event,,,prior]=india(releases)
  const unsupported=[...releases.filter(r=>r.geography!=='India'),{...prior,direction:'down' as const},
    {...prior,period:'2027-08'},{...prior,base:event.base},{...prior,source:event.source}]
  expect(historicalMatch(event,unsupported)).toBeUndefined()
  const earlier={...prior,period:'2023-08',id:'earlier'}
  expect(historicalMatch(event,[earlier,...unsupported,prior])).toEqual(prior)
  expect(renderToStaticMarkup(<PublicContext records={[event]}/>)).not.toContain('Historical comparison')
})

test('F13 uses the same August annual benchmarks for public examples and personal spending',()=>{
  expect(benchmarks(releases).map(o=>[o.label,o.bps])).toEqual([
    ['India CPI',482],['United States CPI-U',340],['Euro area HICP',320],['United Kingdom CPI',310],['Canada CPI',300],['India food (CFPI)',595]
  ])
  expect(india(releases).slice(0,3).map(o=>[o.previousFood,o.food])).toEqual([[552,595],[478,532],[387,420]])
  const us=releases.find(r=>r.geography==='United States')!
  expect(reviewedReleases([{...us,current:999},{...us,source:'https://example.com/'}])).toEqual([])
  expect(benchmarks([])).toEqual([])
})
