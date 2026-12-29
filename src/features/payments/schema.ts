import {z} from 'zod'
import type {Entry} from '@/lib/workspace'
export type Kind=Entry['kind']
export type Draft=Omit<Entry,'addedAt'|'addedBy'>
export const labels={income:'Company income',expense:'Company expenses',payout:'Paid to people'}
export const amountRule=z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(v=>Math.round(Number(v)*100)).refine(n=>n>0)
export const directory=z.array(z.object({id:z.string(),full_name:z.string(),team_id:z.string(),role:z.string(),group_name:z.string().nullable(),is_active:z.boolean()}))
export type Recipient=z.infer<typeof directory>[number]
const cash=z.coerce.number().finite()
export const summary=z.object({company_income:cash,company_expense:cash,paid_to_people:cash,company_balance:cash})
export const stored=z.object({id:z.string(),created_at:z.string(),created_by:z.string().nullable(),amount:cash,note:z.string().nullable()})
export const payout=stored.extend({user_id:z.string(),paid_on:z.string()})
export const transaction=stored.extend({happened_on:z.string(),kind:z.enum(['income','expense'])})
export function fromRow(row:z.infer<typeof payout>|z.infer<typeof transaction>):Entry{
return {id:row.id,addedAt:row.created_at,addedBy:row.created_by??'',amount:Math.round(row.amount*100),note:row.note??'',...('user_id' in row?{kind:'payout',day:row.paid_on,who:row.user_id}:{kind:row.kind,day:row.happened_on,who:''})}
}
