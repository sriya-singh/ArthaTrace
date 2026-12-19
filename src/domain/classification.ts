import Fuse from 'fuse.js'
import {merchantName,normalize} from './merchantNames'
import type {Merchant} from './merchants'
import type {Tx} from './ledger/explorer'

export const normalizationVersion=1
type Source='user_rule'|'dictionary'
type RuleHit={merchant:Merchant;alias:string;source:Source}
export type Suggestion=RuleHit & {via:'exact'|'fuzzy';distance?:number;scoreDirection?:'lower'}
export type ModelSuggestion={via:'local_ml';category:string;modelId:string;version:number;score:number;scoreDirection:'higher'|'lower'}
export type Prediction=(name:string)=>ModelSuggestion|undefined
export type Evidence={
  channel?:string;name?:string;reason?:string
  exact?:RuleHit;choices:Suggestion[];model?:ModelSuggestion
}

const intermediary=/^(?:RAZORPAY|BILLDESK|PAYU|PAYTM|CASHFREE|PHONEPE|GPAY|GOOGLE PAY|BHIM|PAYPAL|PAYMENT GATEWAY|AMAZON)(?: |$)/
const weak=/^(?:UPI|POS|IMPS|NEFT|RTGS|ACH|NACH|ATM|PAYMENT|TRANSFER|CASH|STORE|SHOP|MART|ONLINE|INDIA|REF|BANK|P2M|P2P|\d+)$/

export function paymentFacts(row:Tx) {
  const text=normalize(row.description??'')
  const channel=text.match(/^(UPI|POS|NEFT|IMPS|ACH|NACH|RTGS|ATM)\b/)?.[1]
  let category:string|undefined
  if(!row.category && !row.split && !row.link && !row.classification.confirmed && row.classification.via!=='manual') {
    if(row.amountPaise>0 && /^(?:(?:NEFT|ACH) )?SALARY(?: CREDIT)?$/.test(text)) category='Salary'
    if(row.amountPaise<0 && (channel==='POS' || /\bP2M\b/.test(text)) &&
      !/\b(?:REFUND|REVERSAL|CASH|P2P|TRANSFER)\b/.test(text)) category='Uncategorized'
  }
  return {channel,category}
}

// Build once per directory. Exact lookup uses token spans, never arbitrary substrings.
export function classifier(keys:Map<string,Merchant>,users:Set<string>,predict?:Prediction) {
  const rules=new Map<string,RuleHit>()
  let width=0
  for(const [alias,merchant] of keys) {
    if(weak.test(alias) || intermediary.test(alias)) continue
    rules.set(alias,{alias,merchant,source:users.has(merchant.id)?'user_rule':'dictionary'})
    width=Math.max(width,alias.split(' ').length)
  }
  let fuse:Fuse<RuleHit>|undefined
  const cache=new Map<string,Suggestion[]>()
  function shortlist(name:string) {
    if(name.length<4) return []
    const prior=cache.get(name)
    if(prior) return prior
    fuse??=new Fuse([...rules.values()],{keys:['alias'],threshold:0.3,includeScore:true,ignoreLocation:true,ignoreFieldNorm:true})
    const result:Suggestion[]=[]
    for(const hit of fuse.search(name)) {
      const {alias,merchant}=hit.item
      if(result.some(x=>x.merchant.id===merchant.id)) continue
      if(alias.match(/\d+/g)?.join(' ')!==name.match(/\d+/g)?.join(' ')) continue
      result.push({...hit.item,via:'fuzzy',distance:hit.score,scoreDirection:'lower'})
      if(result.length===3) break
    }
    cache.set(name,result)
    return result
  }
  return (row:Tx,includeSuggestions=true):Evidence=>{
    const facts:Evidence={...paymentFacts(row),choices:[]}
    if(row.classification.confirmed || row.classification.via==='manual' || row.link || row.split ||
      !row.amountPaise) return facts
    const text=normalize(row.description??'')
    if(/\b(?:ATM|CASH WITHDRAWAL|P2P|SELF TRANSFER|REFUND|REVERSAL)\b/.test(text))
      return {...facts,reason:'Cash, transfer or reversal · no purchase inferred'}
    const name=merchantName(row.description??'')?.name
    if(!name || intermediary.test(name) || weak.test(name))
      return {...facts,reason:'No reliable merchant identified'}
    facts.name=name
    const words=name.split(' ')
    const spans:{start:number;end:number;hit:RuleHit}[]=[]
    for(let i=0;i<words.length;i++) {
      for(let n=Math.min(width,words.length-i);n>0;n--) {
        const hit=rules.get(words.slice(i,i+n).join(' '))
        if(!hit) continue
        spans.push({start:i,end:i+n,hit})
        break
      }
    }
    // Drop contained names only. Partially overlapping rules remain competing evidence.
    const hits:RuleHit[]=[]
    for(const span of spans) {
      if(spans.some(other=>other.start<span.start && other.end>=span.end)) continue
      if(!hits.some(h=>h.merchant.id===span.hit.merchant.id)) hits.push(span.hit)
    }
    if(hits.length===1) return {...facts,exact:hits[0]}
    if(hits.length>1) return {...facts,reason:'Conflicting merchant rules',choices:hits.slice(0,3).map(h=>({...h,via:'exact'}))}
    if(!includeSuggestions) return facts
    const choices=shortlist(name)
    if(choices.length) return {...facts,choices,reason:new Set(choices.map(c=>c.merchant.categoryId)).size>1
      ? 'Multiple possible categories':'Similar merchant name'}
    const model=predict?.(name)
    return {...facts,model,reason:model?'Local model suggestion':'No matching merchant rule'}
  }
}
