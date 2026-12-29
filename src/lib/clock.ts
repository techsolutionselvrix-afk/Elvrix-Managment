'use client'
import {useQuery} from '@tanstack/react-query'
import {indiaDay} from './format'
import {connected,rpc} from './supabase/browser'
import {z} from 'zod'
async function sync(){
let instant:string|null
if(connected)instant=z.object({now:z.string()}).parse(await rpc('get_clock')).now
else {
const response=await fetch('/',{method:'HEAD',cache:'no-store'})
instant=response.ok?response.headers.get('Date'):null
}
if(!instant||!Number.isFinite(Date.parse(instant)))throw new Error('CLOCK_UNAVAILABLE')
return {epoch:Date.parse(instant),start:performance.now()}
}
export function useClock(){
const query=useQuery({queryKey:['clock'],queryFn:sync,refetchOnWindowFocus:'always',refetchInterval:300000,retry:1})
const now=()=>{if(!query.data)throw new Error('CLOCK_UNAVAILABLE')
return new Date(query.data.epoch+performance.now()-query.data.start).toISOString()}
return {...query,today:query.data?indiaDay(now()):'',now}
}
