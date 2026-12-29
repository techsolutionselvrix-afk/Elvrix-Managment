'use client'
import {useState} from 'react'
import {Input,Select} from '@/components/ui'
import type {Recipient} from './schema'
export function PersonPicker({people,initial}:{people:Recipient[],initial?:string}){
const [search,set]=useState('')
const [selected,pick]=useState(initial||'')
const options=people.filter(p=>(p.full_name+' '+p.team_id).toLowerCase().includes(search.trim().toLowerCase()))
return <><Input type="search" label="Search by name or team ID" value={search} onChange={e=>{set(e.target.value);pick('')}}/>
<Select label="Person" required name="who" value={selected} onChange={e=>pick(e.target.value)}>
<option value="">{options.length?'Choose a person':'No matching people'}</option>
{options.map(p=><option key={p.id} value={p.id}>{p.full_name} ({p.team_id}) · {p.group_name||p.role}{p.is_active?'':' · Inactive'}</option>)}</Select></>
}
