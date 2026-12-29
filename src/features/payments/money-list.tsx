'use client'
import {useState} from 'react'
import {Button,EmptyState,ErrorState,Skeleton,Dialog,DataTable} from '@/components/ui'
import {moneyError} from '@/lib/errors'
import {rupees,addedTime,formatDate} from '@/lib/format'
import type {Entry} from '@/lib/workspace'
import {useRows,useMoneyWrite} from './queries'
import type {Kind,Recipient} from './schema'
export function MoneyList({kind,month,people,canCorrect,edit}:{kind:Kind,month:string,people:Recipient[],canCorrect:boolean,edit:(row:Entry)=>void}){
const q=useRows(kind,month)
const [limit,more]=useState(20)
const [remove,ask]=useState<Entry>()
const write=useMoneyWrite(canCorrect)
const name=(id:string)=>people.find(p=>p.id===id)?.full_name||'Unknown'
if(q.error)return <ErrorState message={moneyError(q.error)} retry={q.refetch}/>
if(!q.rows)return <Skeleton className="h-48"/>
if(!q.rows.length)return <EmptyState title="No entries for this month"/>
return <><DataTable rows={q.rows.slice(0,limit)} rowKey={x=>x.id} columns={[
{label:'Details',render:x=><div className="min-w-0">{x.who&&<strong>{name(x.who)}</strong>}<p>{x.note}</p><small className="text-quiet">{formatDate(x.day)}</small></div>},
{label:'Amount',render:x=>rupees(x.amount/100)},
{label:'Added',render:x=><div>{addedTime(x.addedAt)}<p className="subtle">Added by {name(x.addedBy)}</p></div>},
...(canCorrect?[{label:'Actions',render:(x:Entry)=><div className="flex gap-2 flex-wrap"><Button variant="secondary" onClick={()=>edit(x)}>Correct</Button><Button variant="danger" onClick={()=>{write.reset();ask(x)}}>Delete</Button></div>}]:[])]}/>
{(q.hasNextPage||q.rows.length>limit)&&<Button loading={q.isFetchingNextPage} onClick={async()=>{if(q.hasNextPage)await q.fetchNextPage();more(limit+20)}}>Load more</Button>}
{canCorrect&&<Dialog title="Delete entry?" open={!!remove} onClose={()=>{if(!write.isPending)ask(undefined)}}>{remove&&<div className="stack"><p>Delete {rupees(remove.amount/100)} · {remove.who?name(remove.who):remove.note}?</p>{write.error&&<p role="alert" className="text-absent">{moneyError(write.error)}</p>}<Button variant="danger" loading={write.isPending} onClick={()=>write.mutate({action:'delete',row:remove,instant:remove.addedAt},{onSuccess:()=>ask(undefined)})}>Confirm delete</Button></div>}</Dialog>}</>
}
