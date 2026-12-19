import {z} from 'zod'

export const sources={
  india:['India','MoSPI · Combined CPI (2024)','https://api.mospi.gov.in/api/cpi/getCPIData?base_year=2024&sector_code=3&state_code=1&division_code=0,1&viz_req=true&limit=100'],
  us:['United States','BLS · CPI-U CUUR0000SA0','https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0'],
  uk:['United Kingdom','ONS · CPI D7G7','https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23/data'],
  euro:['Euro area','Eurostat · All-items HICP','https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?geo=EA&unit=RCH_A&coicop18=TOTAL&lastTimePeriod=24'],
  canada:['Canada','Statistics Canada · CPI 41690973','https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorByReferencePeriodRange?vectorIds=41690973']
} as const

export function canadaUrl(date:string){
  return sources.canada[2]+'&startRefPeriod='+(Number(date.slice(0,4))-3)+'-01-01&endReferencePeriod='+date
}
const rate=z.int().min(-10000).max(10000)
export const snapshot=z.strictObject({
  fetched:z.iso.date(),
  verifiedAt:z.iso.datetime().optional(),
  rows:z.array(z.strictObject({
    period:z.string().regex(/^20\d\d-(0[1-9]|1[012])$/),
    india:rate,food:rate,us:rate.nullable(),uk:rate,euro:rate,canada:rate
  })).min(2).max(24)
}).refine(({rows,fetched})=>rows[0].period>='2026-08' && rows.every((r,i)=>
  r.period<fetched.slice(0,7) && (!i || rows[i-1].period>r.period)))
export type Snapshot=z.infer<typeof snapshot>
export type Rates=Snapshot['rows'][number]
