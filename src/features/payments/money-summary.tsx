'use client'
import Link from 'next/link'
import {useSummary} from './queries'
import {rupees} from '@/lib/format'
import {moneyError} from '@/lib/errors'
import {Skeleton,ErrorState} from '@/components/ui'
import {useMoneyAccess} from '@/lib/finance-access'
export function Balance(){
const access=useMoneyAccess()
if(access.loading)return <Skeleton className="h-44"/>
if(access.error)return <ErrorState message={moneyError(access.error)} retry={access.retry}/>
if(!access.allowed||!access.isFounder)return <ErrorState message={moneyError(new Error('FOUNDER_ONLY'))}/>
return <MoneySummary compact/>
}
export function MoneySummary({compact=false}:{compact?:boolean}){
const {data,error,refetch}=useSummary()
if(error)return <ErrorState message={moneyError(error)} retry={refetch}/>
if(!data)return <Skeleton className="h-44"/>
return <div className={'panel bg-linear-to-br from-blue/15 to-transparent grid gap-4 '+(compact?'':'sm:grid-cols-2 xl:grid-cols-4')}>
<div><h2>Company balance</h2><Link className="text-cyan text-3xl font-display font-semibold" href={compact?'/founder/payments':'#ledger'}>{rupees(data.company_balance)}</Link></div>
{([['Company income',data.company_income],['Company expenses',data.company_expense],['Paid to people',data.paid_to_people]] as const).map(([label,value])=><div key={label} className={compact?'flex flex-wrap justify-between gap-2 border-t border-raised pt-3':'grid gap-1'}><span className="subtle">{label}</span><span className={compact?'':'text-xl font-semibold'}>{rupees(value)}</span></div>)}</div>
}
