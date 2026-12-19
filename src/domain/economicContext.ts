import {z} from 'zod'

const text=z.string().trim().min(1)
const rate=z.int().min(-10000).max(100000)
const publishers={
  'United States':['BLS','CPI-U','https://www.bls.gov/news.release/archives/cpi_09112026.htm'],
  'United Kingdom':['ONS','CPI','https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/consumerpriceinflation/august2026'],
  'Canada':['Statistics Canada','CPI','https://www150.statcan.gc.ca/n1/daily-quotidien/260914/dq260914a-eng.htm'],
  'Euro area':['Eurostat','HICP','https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/2-17092026-ap']
}
const common={
  id:text,topic:z.literal('consumer-inflation'),geography:text,
  period:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  unit:z.literal('YoY percent in basis points'),current:rate,prior:rate,
  direction:z.enum(['up','down','flat']),published:z.iso.date(),effective:z.iso.date().nullable(),
  reviewed:z.iso.date(),excerpt:text.max(200),location:text,limitation:text,
}
const domestic=z.strictObject({
  ...common,geography:z.literal('India'),base:z.int().min(1900),difference:text,
  food:rate.optional(),previousFood:rate.optional(),
  source:z.string().refine(value=>{
    let url:URL
    try {url=new URL(value)} catch {return false}
    return url.protocol==='https:' && ['mospi.gov.in','www.mospi.gov.in'].includes(url.hostname) &&
      !url.username && !url.password && !url.port && !url.search && !url.hash &&
      /^\/(uploads\/documents\/productChartTable|uploads\/PressRelease|sites\/default\/files\/press_release)\/[^/]+\.pdf$/i.test(url.pathname)
  })
}).refine(r=>r.base<=Number(r.period.slice(0,4)) && r.difference.includes(String(r.base)) &&
  (r.food===undefined)===(r.previousFood===undefined))
const international=z.strictObject({
  ...common,geography:z.enum(['United States','United Kingdom','Canada','Euro area']),
  publisher:text,index:text,source:text
}).refine(r=>{
  const [publisher,index,source]=publishers[r.geography]
  return r.publisher===publisher && r.index===index && r.source===source && r.period==='2026-08'
})
const release=z.union([domestic,international]).refine(r=>r.reviewed>=r.published && r.published.slice(0,7)>r.period &&
  r.direction===(r.current>r.prior?'up':r.current<r.prior?'down':'flat') &&
  [...r.excerpt.matchAll(/(-?\d+\.\d+)(?:%| percent)/g)].some(m=>Number(m[1])===r.current/100))

export type Release=z.infer<typeof release>

export function reviewedReleases(records:unknown[]) {
  return records.flatMap(record=>{
    const result=release.safeParse(record)
    return result.success?[result.data]:[]
  }).sort((a,b)=>b.period.localeCompare(a.period)||a.id.localeCompare(b.id))
}

export type Domestic=Extract<Release,{geography:'India'}>
export const india=(records:Release[])=>records.filter((r):r is Domestic=>r.geography==='India')

export function historicalMatch(event:Domestic,records:Release[]) {
  const score=(r:Release)=>Number(r.geography===event.geography)*2+Number(r.direction===event.direction)
  const match=india(records).filter(r=>r.topic===event.topic && r.period<event.period && r.published<event.published &&
    r.id!==event.id && r.source!==event.source && r.base!==event.base)
    .sort((a,b)=>score(b)-score(a)||b.period.localeCompare(a.period)||a.id.localeCompare(b.id))[0]
  // Only compare like-for-like national trends with a documented change in index base.
  return match && score(match)===3?match:undefined
}
