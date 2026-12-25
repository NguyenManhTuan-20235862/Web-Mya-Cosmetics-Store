import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {Problem} from '../../platform/problem.js';
import {hasPermission,type Access} from './permissions.js';
export type ScopedActor=Access&{id:string};
/** The contact-bearing shipment detail and any links to it use the same permission set. */
export const shipmentReadPermissions=['invoice.view','shipment.view','customer.sensitive.view'] as const;
export function shipmentOwner(actor:ScopedActor) {
  return hasPermission(actor,'shipment.view.others')?undefined:actor.id;
}
export function invoiceOwner(actor:ScopedActor) {
  return hasPermission(actor,'invoice.view.others')?undefined:actor.id;
}
export const shipmentScope=(owner?:string)=>owner?sql`(i.created_by=${owner} or s.assignee_id in (select id from employees where user_id=${owner}))`:sql`true`;
export async function assertShipment(db:Kysely<Schema>,id:string,actor:ScopedActor,invoice=false) {
  const {rows}=await sql`select 1 from shipments s join delivery_invoices i on i.id=s.invoice_id where ${invoice?sql`i.id=${id}`:sql`s.id=${id}`} and ${shipmentScope(shipmentOwner(actor))}`.execute(db);
  if(!rows.length)throw new Problem(404,'SHIPMENT_NOT_FOUND','Không tìm thấy vận đơn.');
}
export async function assertPosInvoice(db:Kysely<Schema>,id:string,actor:ScopedActor) {
  const owner=invoiceOwner(actor);
  const {rows}=await sql`select 1 from sales_pos_invoices where id=${id} and (${owner??null}::uuid is null or created_by=${owner??null})`.execute(db);
  if(!rows.length)throw new Problem(404,'INVOICE_NOT_FOUND','Không tìm thấy hóa đơn.');
}
