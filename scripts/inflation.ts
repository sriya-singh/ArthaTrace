import {z} from 'zod'
import {snapshot,sources,canadaUrl,type Snapshot} from '../src/domain/inflation.ts'

const numeric=z.union([z.number(),z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)])
const point=z.object({value:numeric})
const series=z.record(z.string(),z.number())
const month=(year:string,n:number)=>year+'-'+String(n).padStart(2,'0')
const bps=(value:number)=>Math.round(value*100)
type Series=Record<string,number>
function put(data:Series,key:string,value:number){
  if(!/^20\d\d-(0[1-9]|1[012])$/.test(key) || key in data) throw Error('Invalid or duplicate period '+key)
  data[key]=value
}
export function annual(indices:Series){
  const rates:Series={}
  for(const [period,current] of Object.entries(indices)){
    const prior=indices[(Number(period.slice(0,4))-1)+period.slice(4)]
    if(current<=0) throw Error('Invalid CPI index')
    if(prior) rates[period]=Math.round((current/prior-1)*1000)*10
  }
  return rates
}
type Payload=Record<keyof typeof sources,unknown>
export function normalize(raw:Payload,fetched:string){
  const india:Series={},food:Series={},uk:Series={},euro:Series={},usIndex:Series={},caIndex:Series={}
  const domestic=z.object({data:z.array(z.object({
    base_year:z.literal('2024'),state:z.literal('All India'),sector:z.literal('Combined'),
    year:z.string(),month_code:z.number(),division:z.string(),group:z.string().nullable(),
    series:z.string(),inflation:numeric.nullable()
  }))}).parse(raw.india)
  for(const r of domestic.data){
    if(r.group!==null || r.series!=='Current' || r.inflation===null) continue
    if(r.division==='CPI (General)' || r.division==='Food and beverages')
      put(r.division==='CPI (General)'?india:food,month(r.year,r.month_code),bps(r.inflation))
  }
  const ons=z.object({description:z.object({cdid:z.literal('D7G7')}),months:z.array(
    point.extend({date:z.string(),sourceDataset:z.literal('MM23')}))}).parse(raw.uk)
  for(const r of ons.months.slice(-24)){
    const [year,name]=r.date.split(' ')
    put(uk,month(year,'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(name)+1),bps(r.value))
  }
  const dimension=z.object({category:z.object({index:series})})
  const eu=z.object({source:z.literal('ESTAT'),value:series,dimension:z.object({
    geo:dimension,unit:dimension,coicop18:dimension,time:dimension
  }),size:z.tuple([z.literal(1),z.literal(1),z.literal(1),z.literal(1),z.number()])}).parse(raw.euro)
  const d=eu.dimension
  if(d.geo.category.index.EA!==0 || d.unit.category.index.RCH_A!==0 || d.coicop18.category.index.TOTAL!==0)
    throw Error('Unexpected HICP series')
  for(const [key,i] of Object.entries(d.time.category.index))
    if(eu.value[i]!==undefined) put(euro,key,bps(eu.value[i]))
  const bls=z.object({status:z.literal('REQUEST_SUCCEEDED'),Results:z.object({series:z.tuple([z.object({
    seriesID:z.literal('CUUR0000SA0'),data:z.array(z.object({year:z.string(),period:z.string(),value:z.string()}))
  })])})}).parse(raw.us)
  for(const r of bls.Results.series[0].data){
    if(r.period==='M13'||r.value==='-') continue
    put(usIndex,r.year+'-'+r.period.slice(1),numeric.parse(r.value))
  }
  const ca=z.tuple([z.object({status:z.literal('SUCCESS'),object:z.object({
    vectorId:z.literal(41690973),vectorDataPoint:z.array(point.extend({refPer:z.string()}))
  })})]).parse(raw.canada)
  for(const r of ca[0].object.vectorDataPoint) put(caIndex,r.refPer.slice(0,7),r.value)
  const us=annual(usIndex),canada=annual(caIndex)
  const rows=Object.keys(india).sort().reverse().filter(k=>[food,uk,euro,canada].every(s=>k in s))
    .slice(0,12).map(period=>({period,india:india[period],food:food[period],us:us[period]??null,
      uk:uk[period],euro:euro[period],canada:canada[period]}))
  if(rows[0]?.us==null && rows[1]?.us==null) throw Error("Missing US data")
  return snapshot.parse({fetched,rows})
}

export function changed(next:Snapshot,old?:Snapshot){
  const latest=next.rows[0].period
  if(Date.parse(next.fetched)-Date.parse(latest+'-01')>120*86400000) throw Error('Stale common period')
  if(!old) return true
  if(next.rows.length<old.rows.length || latest<old.rows[0].period || old.rows.some(r=>r.period>=next.rows.at(-1)!.period &&
    !next.rows.some(n=>n.period===r.period && (r.us===null || n.us!==null)))) throw Error('Missing previously available data')
  return JSON.stringify(next.rows)!==JSON.stringify(old.rows)
}

// Compare new readings with the approved baseline, never with a revised candidate.
export function reviewReasons(next:Snapshot,old?:Snapshot):string[]{
  if(!old) return ['First snapshot requires review']
  const reasons:string[]=[]
  const latest=old.rows[0]
  const following=new Date(latest.period+'-01')
  following.setUTCMonth(following.getUTCMonth()+1)
  const expected=next.rows[0].period===latest.period?old.rows.map(r=>r.period):
    [following.toISOString().slice(0,7),...old.rows.map(r=>r.period)].slice(0,12)
  if(next.rows.map(r=>r.period).join()!==expected.join()) reasons.push('Unexpected month sequence')
  if(next.fetched<old.fetched) reasons.push('Download date moved backwards')
  for(const row of next.rows){
    const prior=old.rows.find(r=>r.period===row.period)
    for(const key of ['india','food','us','uk','euro','canada'] as const){
      const before=(prior??latest)[key],after=row[key]
      if(prior && before===after) continue
      if(before===null || after===null || Math.abs(after-before)>(prior?50:200))
        reasons.push(row.period+' '+key+' changed from '+before+' to '+after+' basis points')
    }
  }
  return reasons
}

export function verifyUnchanged(next:Snapshot,old:Snapshot|undefined,now:Date){
  if(!old || changed(next,old)) throw Error('Rates differ or snapshot missing. Run a normal refresh first.')
  const verifiedAt=now.toISOString()
  if(next.fetched<old.fetched || (old.verifiedAt && verifiedAt<=old.verifiedAt))
    throw Error('Verification time must advance')
  return snapshot.parse({...old,verifiedAt})
}

export async function download(fetched:string){
  const data={} as Payload
  await Promise.all((Object.keys(sources) as (keyof Payload)[]).map(async key=>{
    const url=key==='canada'?canadaUrl(fetched):sources[key][2]
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'error'})
      if(!response.ok) throw Error('HTTP '+response.status)
      data[key]=await response.json()
    }catch(cause){throw Error('Download failed for '+key,{cause})}
  }))
  return normalize(data,fetched)
}
