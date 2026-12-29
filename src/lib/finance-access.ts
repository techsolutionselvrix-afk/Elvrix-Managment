'use client'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useWorkspace} from './workspace'
import {browser,connected,rpc} from './supabase/browser'
import {z} from 'zod'
import {useEffect} from 'react'
export const refresh={refetchOnWindowFocus:'always',refetchInterval:30000,retry:1,gcTime:0} as const
export function useFinanceIdentity(){
const {me,founder}=useWorkspace()
const q=useQuery({...refresh,enabled:connected,queryKey:['finance-identity'],queryFn:async()=>{
const {data:{user}}=await browser().auth.getUser()
if(!user)throw new Error('SESSION_REQUIRED')
const {data,error}=await browser().from('profiles').select('role').eq('id',user.id).single()
if(error)throw error
return {id:user.id,founder:data.role==='founder'}
}})
return {...q,data:connected?q.data:{id:me.id,founder},isPending:connected&&q.isPending}
}
export function useMoneyAccess(){
const {data,me,founder}=useWorkspace()
const identity=useFinanceIdentity()
const client=useQueryClient()
const q=useQuery({...refresh,queryKey:['money-access'],enabled:connected&&!!identity.data,queryFn:async()=>z.boolean().parse(await rpc('can_manage_money'))})
const local=me.active&&(founder||data.groups.some(g=>g.id===me.group&&g.can_manage_money))
const allowed=connected?!!identity.data&&q.data===true&&!q.error&&!identity.error:local
useEffect(()=>{if(!allowed)for(const key of [['money-people'],['money-summary'],['payouts','all'],['transactions']])client.removeQueries({queryKey:key,type:'inactive'})},[allowed,client])
return {allowed,loading:connected&&!identity.error&&(identity.isPending||q.isPending),error:identity.error||q.error,retry:()=>identity.error?identity.refetch():q.refetch(),isFounder:identity.data?.founder===true}
}
export function useFinanceSession(){
const client=useQueryClient()
useEffect(()=>{
if(!connected)return
const {data}=browser().auth.onAuthStateChange((event,session)=>{
const prior=client.getQueryData<{id:string}>(['finance-identity'])
if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&prior&&prior.id!==session?.user.id)){
client.clear()
window.location.reload()
}
})
return ()=>data.subscription.unsubscribe()
},[client])
}
