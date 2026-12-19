import {test,expect} from 'vitest'
import {annual,changed,normalize,reviewReasons,verifyUnchanged} from '../scripts/inflation'
import {snapshot} from '../src/domain/inflation'

const category=(index:Record<string,number>)=>({category:{index}})
const data={
  india:{data:[9,10].flatMap(month_code=>['CPI (General)','Food and beverages'].map(division=>({
    year:'2026',month_code,division,base_year:'2024',state:'All India',sector:'Combined',
    group:null,series:'Current',inflation:division==='CPI (General)'?'4.50':'0'
  })))},
  uk:{description:{cdid:'D7G7'},months:['SEP','OCT'].map(m=>({sourceDataset:'MM23',date:'2026 '+m,value:'-0.3'}))},
  euro:{source:'ESTAT',size:[1,1,1,1,2],dimension:{geo:category({EA:0}),unit:category({RCH_A:0}),
    coicop18:category({TOTAL:0}),time:category({'2026-09':0,'2026-10':1})},value:{0:3,1:2.8}},
  us:{status:'REQUEST_SUCCEEDED',Results:{series:[{seriesID:'CUUR0000SA0',data:[
    {year:'2025',period:'M09',value:'100'},{year:'2026',period:'M09',value:'102.56'}
  ]}]}},
  canada:[{status:'SUCCESS',object:{vectorId:41690973,vectorDataPoint:['09','10'].flatMap(m=>[
    {refPer:'2025-'+m+'-01',value:100},{refPer:'2026-'+m+'-01',value:101}
  ])}}]
}
const feed=normalize(data,'2026-11-20')
test('manual verification changes only the timestamp and can repeat on the same day',()=>{
  const date=new Date('2026-11-21T04:23:00Z')
  const live={...feed,fetched:'2026-11-21'}
  const first=verifyUnchanged(live,feed,date)
  expect(first).toEqual({...feed,verifiedAt:date.toISOString()})
  expect(reviewReasons(first,feed)).toEqual([])
  expect(changed(live,first)).toBe(false)
  expect(verifyUnchanged(live,first,new Date(+date+1000)).rows).toEqual(feed.rows)
  expect(()=>verifyUnchanged(live,first,date)).toThrow()
})
test('test mode rejects even minor revisions, missing snapshots and stale feeds',()=>{
  const revised=structuredClone(feed)
  revised.rows[0].food++
  expect(()=>verifyUnchanged(revised,feed,new Date())).toThrow()
  expect(()=>verifyUnchanged(feed,undefined,new Date())).toThrow()
  expect(()=>verifyUnchanged({...feed,fetched:'2027-04-01'},feed,new Date())).toThrow()
})
test('F13 only permits routine changes relative to published observations',()=>{
  expect(reviewReasons(feed)).toHaveLength(1)
  const old=structuredClone(feed)
  old.rows[0].us=200
  const next=structuredClone(old)
  next.rows[1].uk-=50
  expect(reviewReasons(next,old)).toEqual([])
  next.rows[1].uk--
  expect(reviewReasons(next,old)).toHaveLength(1)
  const month={...old.rows[0],period:'2026-11',india:650}
  const update={fetched:'2026-12-15',rows:[month,...old.rows]}
  expect(reviewReasons(update,old)).toEqual([])
  month.india++
  expect(reviewReasons(update,old)).toHaveLength(1)
  month.india--
  month.us=null
  expect(reviewReasons(update,old)).toHaveLength(1)
  month.us=200
  month.period='2026-12'
  expect(reviewReasons(update,old)).toContain('Unexpected month sequence')
})
test('F13 compares exact calendar months and preserves unavailable, negative and zero rates',()=>{
  expect(feed.rows[0]).toEqual({period:'2026-10',india:450,food:0,us:null,uk:-30,euro:280,canada:100})
  expect(feed.rows[1].us).toBe(260)
  expect(annual({'2025-01':100,'2026-02':105})).toEqual({})
})
test('F13 rejects incorrect series, duplicate months and extra snapshot fields',()=>{
  expect(()=>normalize({...data,uk:{}},feed.fetched)).toThrow()
  expect(()=>normalize({...data,india:{data:data.india.data.concat(data.india.data)}},feed.fetched)).toThrow()
  expect(snapshot.safeParse({...feed,url:'untrusted'}).success).toBe(false)
})
test('F13 ignores fetch-only changes, detects revisions and blocks stale or incomplete replacements',()=>{
  expect(changed({...feed,fetched:'2026-11-21'},feed)).toBe(false)
  const revised=structuredClone(feed)
  revised.rows[1].india++
  expect(changed(revised,feed)).toBe(true)
  revised.rows[1].us=null
  expect(()=>changed(revised,feed)).toThrow()
  expect(()=>changed({...feed,fetched:'2027-04-01'},feed)).toThrow()
})
