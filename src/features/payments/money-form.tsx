'use client'
import {useRef,useState} from 'react'
import {Button,Input,DatePicker,Dialog,useToast} from '@/components/ui'
import {values} from '@/components/shared'
import {uid,type Entry} from '@/lib/workspace'
import {rupees} from '@/lib/format'
import {moneyError} from '@/lib/errors'
import {useMoneyWrite} from './queries'
import {amountRule,labels,type Draft,type Kind,type Recipient} from './schema'
import {PersonPicker} from './person-picker'
export function MoneyForm({kind,people,today,now,edit,canCorrect,finish}:{kind:Kind,people:Recipient[],today:string,now:()=>string,edit?:Entry,canCorrect:boolean,finish:(month?:string)=>void}){
const [id,setId]=useState(()=>edit?.id||uid())
const [pending,confirm]=useState<Draft>()
const [error,set]=useState<{field:string,message:string}>()
const lock=useRef(false)
const attempted=useRef(false)
const write=useMoneyWrite(canCorrect)
const toast=useToast()
const paid=kind==='payout'
const person=people.find(p=>p.id===pending?.who)
async function save(row:Draft){
if(lock.current)return
lock.current=true
set(undefined)
try{
const retry=attempted.current
attempted.current=true
await write.mutateAsync({action:edit?'edit':'add',row,instant:now(),retry})
attempted.current=false
confirm(undefined);setId(uid());finish(row.day.slice(0,7));toast(edit?'Entry corrected.':'Entry saved.')
}catch(err){confirm(undefined);set({field:'form',message:moneyError(err)})}
finally{lock.current=false}
}
const problem=(field:string)=>error?.field===field?error.message:undefined
return <><form key={id} className="panel stack" onSubmit={e=>{
const f=values(e)
if(lock.current)return
const amount=amountRule.safeParse(f.amount)
if(!amount.success)return set({field:'amount',message:'Enter a positive amount with up to 2 decimals.'})
if(!f.day||f.day>today)return set({field:'day',message:moneyError(new Error('FUTURE_DATE'))})
if(!paid&&!f.note)return set({field:'note',message:'Enter a note.'})
const row={id,kind,amount:amount.data,day:f.day,note:f.note,who:f.who||''}
if(paid){if(!people.some(p=>p.id===row.who))return;confirm(row)}else void save(row)
}}>
<h2>{edit?'Correct':'Add'} · {labels[kind]}</h2>
{kind==='expense'&&<p className="text-waiting">Do not add salaries here. Use Paid to people.</p>}
<fieldset disabled={write.isPending} className="stack">
{paid&&<PersonPicker people={people} initial={edit?.who}/>}
<Input label="Amount (₹)" name="amount" inputMode="decimal" required defaultValue={edit&&edit.amount/100} error={problem('amount')}/>
<DatePicker label={paid?'Payment date':'Date'} name="day" required max={today} defaultValue={edit?.day||today} error={problem('day')}/>
<Input label="Note" name="note" defaultValue={edit?.note} required={!paid} help={paid?'Optional':undefined} error={problem('note')}/>
{problem('form')&&<p role="alert" className="text-absent">{problem('form')}</p>}
<Button type="submit" loading={write.isPending}>Save entry</Button>
{edit&&<Button variant="secondary" onClick={()=>finish()}>Cancel</Button>}
</fieldset></form>
<Dialog open={!!pending} title="Confirm payment" onClose={()=>{if(!lock.current)confirm(undefined)}}>
{pending&&person&&<><p>{edit?'Save':'Add'} {rupees(pending.amount/100)} for {person.full_name} ({person.team_id})?</p><div className="mt-5 flex flex-wrap gap-3 justify-end"><Button variant="secondary" disabled={write.isPending} onClick={()=>confirm(undefined)}>Cancel</Button><Button loading={write.isPending} onClick={()=>save(pending)}>Confirm payment</Button></div></>}
</Dialog></>
}
