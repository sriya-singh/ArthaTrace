import {normalize} from './merchantNames'
import type {Tx} from './ledger/explorer'
import type {Category} from './merchants'

export const incomeLabels=['Salary','Freelance','Business income','Interest','Dividends','Rental income','Other income']
const matches=(name:string|undefined,labels:string[])=>labels.some(l=>l.toLowerCase()===name?.trim().toLowerCase())
type Labels=Pick<Tx,'category'|'subcategory'>
export function incomeCategory({category}:Labels) {
  return matches(category,['Income',...incomeLabels,'Payroll','Wages'])
}
export function salaryCategory(row:Labels) {
  return incomeCategory(row) && matches(row.subcategory||row.category,['Salary','Payroll','Wages'])
}
export function investmentCategory({category}:Labels) {
  return matches(category,['Investment','Mutual funds','Stocks','Fixed deposits'])
}
export function expense(row:Tx) {
  return !row.link && row.amountPaise<0 && (!!row.split || (!!row.category && !investmentCategory(row) && !incomeCategory(row)))
}
export function categoryFields(name:string|undefined,categories:Category[]) {
  const c=categories.find(c=>matches(name,[c.name]))??categories.find(c=>matches(name,[categoryInput(c,categories)]))
  const parent=c?.parent && categories.find(p=>p.id===c.parent)
  return {category:parent?parent.name:c?.name||name?.trim()||undefined,subcategory:parent?c?.name:undefined,categoryId:c?.id}
}
export function categoryInput(c:Category,categories:Category[]) {
  const parent=categories.find(p=>p.id===c.parent)
  return parent && categories.some(other=>other.id!==c.id && matches(other.name,[c.name]))
    ? parent.name+' / '+c.name:c.name
}

const tree:Record<string,string[]>={
  Housing:['Rent','Maintenance'],Groceries:['Supermarket','Produce'],'Food delivery':['Meal orders'],
  Dining:['Restaurants','Cafés'],Transport:['Public transit','Fuel','Taxi'],Utilities:['Electricity','Internet','Water'],
  Healthcare:['Pharmacy','Medical visits'],Entertainment:['Streaming','Cinema'],Education:['Tuition','Books'],
  Shopping:['Clothing','Electronics'],Insurance:['Health cover','Life cover'],Travel:['Flights','Hotels'],
  'Debt payments':['Loan instalments'],Investment:['Mutual funds','Stocks','Fixed deposits'],Other:['Cloud storage','Donations'],Income:incomeLabels,
}
export const roots=Object.keys(tree).flatMap((name):Category[]=>[
  {id:name,name,archived:false},...tree[name].map(child=>({id:name+'/'+child,parent:name,name:child,archived:false}))
])

export function categoryList(custom:Category[]) {
  // Reuse older vault IDs only for the same active path. A label in another
  // branch must never suppress a built-in income option.
  const income=custom.find(c=>!c.archived && !c.parent && normalize(c.name)==='INCOME')
  const parent=income?.id??'Income'
  const children=roots.filter(c=>c.parent==='Income').map(c=>
    custom.find(x=>!x.archived && x.parent===parent && normalize(x.name)===normalize(c.name))??{...c,parent})
  const first=[income??roots.find(c=>c.id==='Income')!,...children]
  const included=new Set(first.map(c=>c.id))
  const all=[...first,...roots.filter(c=>c.id!=='Income' && c.parent!=='Income'),...custom.filter(c=>!included.has(c.id))]
  return all.filter(c=>!c.parent).flatMap(c=>[c,...all.filter(x=>x.parent===c.id)])
    .concat(all.filter(c=>c.parent && !all.some(p=>p.id===c.parent && !p.parent)))
}

export function activeCategories(categories:Category[]) {
  const parents=new Set(categories.filter(c=>!c.archived && !c.parent).map(c=>c.id))
  return categories.filter(c=>!c.archived && (!c.parent || parents.has(c.parent)))
}
