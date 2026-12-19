import {lazy,Suspense,type ComponentProps} from 'react'

const ReportChart=lazy(()=>import('./ReportChart'))
export function Chart(props:ComponentProps<typeof ReportChart>) {
  return <Suspense fallback={<p>Loading graph…</p>}><ReportChart {...props}/></Suspense>
}
export function shortMonth(period:string) {
  return new Date(period+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'})
}
