'use client'
import {useInfiniteQuery,useMutation,useQuery,useQueryClient} from '@tanstack/react-query'
import {z} from 'zod'
import {browser,connected,rpc} from '@/lib/supabase/browser'
import {refresh,useFinanceIdentity,useMoneyAccess} from '@/lib/finance-access'
import {useWorkspace,type Entry} from '@/lib/workspace'
import {directory,fromRow,payout,transaction,summary,type Draft,type Kind} from './schema'

export function useMoneyPeople(){
const {people,group}=useWorkspace()
const q=useQuery({...refresh,queryKey:['money-people'],enabled:connected,queryFn:async()=>directory.parse(await rpc('money_people'))})
const rows=connected?q.data:people.map(p=>({id:p.id,team_id:p.id,full_name:p.name||p.id,role:p.id==='Founder'?'founder':'member',group_name:p.id==='Founder'?'Founder':group(p.group),is_active:p.active}))
return {...q,data:rows?.slice().sort((a,b)=>Number(b.is_active)-Number(a.is_active)||a.full_name.localeCompare(b.full_name))}
}
export function useSummary(){
const {data:{entries}}=useWorkspace()
const q=useQuery({...refresh,queryKey:['money-summary'],enabled:connected,queryFn:async()=>{
const value=await rpc('money_summary')
return summary.parse(Array.isArray(value)?value[0]:value)
}})
const sum=(kind:Kind)=>entries.reduce((s,x)=>s+(x.kind===kind?x.amount:0),0)
const income=sum('income'),expense=sum('expense'),paid=sum('payout')
return {...q,data:connected?q.data:{company_balance:(income-expense-paid)/100,company_income:income/100,company_expense:expense/100,paid_to_people:paid/100}}
}
const size=20
async function readRows(kind:Kind,month:string,offset:number,who?:string){
const payment=kind==='payout'
const column=payment?'paid_on':'happened_on'
let query=browser().from(payment?'payouts':'company_transactions').select('*',{count:'exact'})
if(who)query=query.eq('user_id',who)
if(!payment)query=query.eq('kind',kind)
if(month){
const [year,m]=month.split('-').map(Number)
const next=new Date(Date.UTC(year,m,1)).toISOString().slice(0,10)
query=query.gte(column,month+'-01').lt(column,next)
}
const {data,error,count}=await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+size-1)
if(error)throw error
const rows=(payment?payout.array().parse(data):transaction.array().parse(data)).map(fromRow)
return {rows,next:offset+size<(count??0)?offset+size:undefined}
}
export function useRows(kind:Kind,month:string,who?:string){
const {data:{entries}}=useWorkspace()
const queryKey=who?['payouts',who]:kind==='payout'?['payouts','all',month]:['transactions',kind,month]
const q=useInfiniteQuery({...refresh,refetchInterval:who?60000:30000,queryKey,enabled:connected,initialPageParam:0,queryFn:({pageParam})=>readRows(kind,month,pageParam,who),getNextPageParam:last=>last.next})
const rows=connected?q.data?.pages.flatMap(p=>p.rows):entries.filter(x=>x.kind===kind&&x.day.startsWith(month)&&(!who||x.who===who)).sort((a,b)=>b.addedAt.localeCompare(a.addedAt))
return {...q,rows}
}
export function useReceivedTotal(founder:boolean,local:Entry[]){
const dashboard=founder?'founder_dashboard':'my_dashboard'
const q=useQuery({...refresh,refetchInterval:founder?30000:60000,queryKey:[founder?'founder-dashboard':'my-dashboard'],enabled:connected,queryFn:async()=>z.record(z.string(),z.unknown()).parse(await rpc(dashboard))})
return {...q,total:connected?q.data&&Number(q.data[founder?'my_received':'received']):local.reduce((n,r)=>n+r.amount,0)/100}
}
type Action='add'|'edit'|'delete'
async function write(action:Action,row:Draft,retry:boolean){
const table=browser().from(row.kind==='payout'?'payouts':'company_transactions')
const common={amount:row.amount/100,note:row.note||null}
const values=row.kind==='payout'?{...common,user_id:row.who,paid_on:row.day}:{...common,kind:row.kind,happened_on:row.day}
const query=action==='delete'?table.delete().eq('id',row.id):action==='edit'?table.update(values).eq('id',row.id):table.insert({id:row.id,...values})
const {error}=await query.select('id').single()
if(error&&!(action==='add'&&retry&&error.code==='23505'))throw error
}
export function useMoneyWrite(canCorrect:boolean){
const {data,patch,me}=useWorkspace()
const client=useQueryClient()
const {allowed,isFounder}=useMoneyAccess()
return useMutation({mutationFn:async({action,row,instant,retry=false}:{action:Action,row:Draft,instant:string,retry?:boolean})=>{
if(!allowed)throw new Error('FINANCE_ONLY')
if(action!=='add'&&(!canCorrect||!isFounder))throw new Error('FOUNDER_ONLY')
if(connected)return write(action,row,retry)
const entries=data.entries
if(action==='add'){
if(!entries.some(x=>x.id===row.id))patch({entries:[{...row,addedAt:instant,addedBy:me.id},...entries]})
}else patch({entries:action==='delete'?entries.filter(x=>x.id!==row.id):entries.map(x=>x.id===row.id?{...x,...row}:x)})
},onSuccess:async()=>{await Promise.all(['payouts','transactions','money-summary','my-dashboard','founder-dashboard'].map(k=>client.invalidateQueries({queryKey:[k]})))},onError:()=>{void client.invalidateQueries({queryKey:['money-access']})}})
}
