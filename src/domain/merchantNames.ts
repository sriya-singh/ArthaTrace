import Fuse from 'fuse.js'

export const normalize=(text:string)=>text.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()

// Search only. Never use fuzzy matches for an automatic financial decision.
export function fuzzy<T>(items:T[],query:string,fields:(item:T)=>(string|undefined)[],mode:'phrase'|'keywords'='phrase') {
  const key=normalize(query)
  if(!key) return items
  const documents=items.map(item=>({item,text:fields(item).map(s=>normalize(s??''))}))
  if(mode==='keywords') {
    const index=new Fuse(documents,{keys:['text'],threshold:0.35,ignoreLocation:true,ignoreFieldNorm:true,includeScore:true})
    const scores=documents.map(()=>0)
    for(const word of new Set(key.split(' '))) {
      const hits=new Map<number,number>()
      if(word.length>=3 && !/^\d+$/.test(word))
        for(const hit of index.search(word)) hits.set(hit.refIndex,hit.score??1)
      documents.forEach(({text},i)=>{
        if(!text.some(s=>s.includes(word))) scores[i]+=hits.get(i)??Infinity
      })
    }
    return documents.map(({item},i)=>({item,score:scores[i]})).filter(r=>Number.isFinite(r.score))
      .sort((a,b)=>a.score-b.score).map(r=>r.item)
  }
  if(key.length<4 || /^\d+$/.test(key))
    return documents.filter(d=>d.text.some(s=>s.includes(key))).map(d=>d.item)
  const index=new Fuse(documents,{keys:['text'],threshold:0.32,ignoreLocation:true,ignoreFieldNorm:true})
  return index.search(key).map(hit=>hit.item.item)
}

type PaymentFields={merchant?:string;description?:string;reference?:string}
const paymentText=(row:PaymentFields)=>[row.merchant,row.description,row.reference]

export function findPayments<T extends PaymentFields & {postedOn:string}>(rows:T[],query:string) {
  const phrase=fuzzy<T>(rows,query,paymentText)
  const matches=phrase.length ? phrase : fuzzy<T>(rows,query,paymentText,'keywords')
  return {
    matches:[...matches].sort((a,b)=>b.postedOn.localeCompare(a.postedOn)),
    fallback:!phrase.length && matches.length>0
  }
}

// Strip payment metadata, not merchant names. Keep digits such as "Store 24".
const channel=/^(UPI|POS|IMPS|NEFT|ACH|NACH|RTGS|ECOM|VPS|IPS|DEBIT CARD|CARD)\b/
const routing=/^(?:DR|DEBIT|PAYMENT|PURCHASE|P2M|MERCHANT|TXN|REF|RRN|NO|TO|SALE|INR|IND|INDIA|\d{5,}|[A-Z]{4}0[A-Z0-9]{6}|(?:REF|RRN|TXN)\d{5,})$/
const generic=/^(?:UPI|POS|IMPS|NEFT|RTGS|ACH|NACH|ATM|CASH|P2P|TRANSFER|PAYMENT|BILL PAYMENT|CARD PAYMENT|DEBIT|WITHDRAWAL|CHARGES|INTEREST|EMI|RENT|SALARY|REFUND|OTHER|FOOD|SHOP|GOOGLE PAY|GPAY|PAYTM|PHONEPE|RAZORPAY|BILLDESK|PAYU|CASHFREE|BHIM|HDFC|ICICI|AXIS|SBI|YES BANK|KOTAK|BANK|CREDIT CARD|SERVICE CHARGE|GST|TO TRANSFER|BY TRANSFER|P2M)(?: |$)/
const shop=/\b(?:STORES?|MART|SUPERMARKET|MARKET|GROCERY|GROCERIES|BAKERY|CAFE|RESTAURANT|HOTEL|PHARMACY|TRADERS|RETAIL|SERVICES|ENTERPRISES|LTD|LIMITED|PETROL|DAIRY|HOSPITAL|CLINIC|BOOKS|KITCHEN|SALON|FUEL|STATIONERY)\b/

export function merchantName(text:string) {
  const raw=text.normalize('NFKC').toUpperCase().trim()
  const whole=normalize(raw)
  if(!whole || /\b(?:P2P|ATM|CASH WITHDRAWAL|REVERSAL|SELF TRANSFER|REFUND)\b/.test(whole)) return
  const mode=whole.match(channel)?.[1]
  const segmented=mode && raw.startsWith(mode+'-') && raw.includes('@') ? raw.replaceAll('-','/') : raw
  const fields=segmented.replace(/[^\s/|:]+@[^\s/|:]+/gu,' ').split(/[/|:*]+|\s+-\s+|(?<=\d{5})-|-(?=\d{5})/u)
    .map(normalize).filter(Boolean)
  if(mode && fields.length) fields[0]=fields[0].replace(channel,'').trim()
  const candidates=fields.map(s=>s.replace(/^(?:(?:DR|P2M|PURCHASE|DEBIT|TXN|SALE|INR|REF|RRN|\d{5,}) +)+/,'')
    .replace(/ +(?:REF |RRN |TXN )?\d{5,}$/,'').trim())
    .filter(s=>s && !routing.test(s) && !generic.test(s) && !/^\d+$/.test(s))
  const first=candidates[0]?.replace(/ (?:MUMBAI|BENGALURU|BANGALORE|HYDERABAD|DELHI|CHENNAI|PUNE|KOLKATA)(?: IND| IN)?$/,'')
  if(!first || first.length<3 || first.length>80 || !/\p{L}/u.test(first) || /\d{5,}/.test(first)) return
  if((mode && ['NEFT','IMPS','RTGS','ACH','NACH'].includes(mode) || mode==='UPI' && raw.includes('@') && first.includes(' ')) &&
    !whole.includes('P2M') && !shop.test(first)) return
  if(!mode && raw.includes('@') && !shop.test(first)) return
  if(mode==='UPI' && candidates.length>1 && fields.filter(Boolean).length===candidates.length) return
  return {name:first}
}

const filler=/^(?:THE|AND|PVT|PRIVATE|ONLINE|INDIA|INR|ORDER|BRANCH|PAYMENTS?|PURCHASE|MERCHANT|UPI|POS|REF|BANK|PAY|CITY|ROAD|LIMITED|IND|NAGAR|NORTH|SOUTH|EAST|WEST|\d+)$/
export function phrases(name:string) {
  const words=name.split(' ')
  const keys=new Set<string>()
  for(let start=0;start<words.length;start++) {
    for(let n=1;n<=Math.min(4,words.length-start);n++) {
      const tokens=words.slice(start,start+n)
      if(tokens.some(t=>t.length>=3 && !filler.test(t) && !shop.test(t))) keys.add(tokens.join(' '))
    }
  }
  return keys
}
