import {sql,type Kysely} from 'kysely';
import type {Schema} from '../../platform/db.js';
import {shipmentScope,shipmentOwner,shipmentReadPermissions,type ScopedActor} from '../identity/sales-document-scope.js';
import {hasPermission} from '../identity/permissions.js';

type ShipmentSource={movementId:string;id:string;code:string};

/** Only link posted shipment lines that the same actor may open on the shipment screen. */
export async function readShipmentLedgerSources(db:Kysely<Schema>,actor:ScopedActor,movementIds:readonly string[]){
  if(!movementIds.length||!shipmentReadPermissions.every(permission=>hasPermission(actor,permission)))
    return new Map<string,Omit<ShipmentSource,'movementId'>>();
  const {rows}=await sql<ShipmentSource>`
    select m.id as "movementId",s.id,s.code
    from stock_movements m
    join stock_movements p on p.id=case when m.kind='PICKUP' then m.id else m.source_movement_id end
      and p.kind='PICKUP' and p.document_type='SHIPMENT' and p.product_id=m.product_id and p.warehouse_id=m.warehouse_id
    join shipments s on s.id=p.document_id
    join delivery_invoices i on i.id=s.invoice_id and i.warehouse_id=p.warehouse_id
    join delivery_invoice_lines l on l.id=p.line_id and l.invoice_id=i.id and l.product_id=p.product_id
      and -l.quantity_base=p.delta
    where m.id=any(${movementIds}::uuid[]) and m.document_type='SHIPMENT' and ${shipmentScope(shipmentOwner(actor))}
      and (m.kind='PICKUP' or (m.kind='DELIVERY_RETURN' and m.delta>0 and (
        (m.document_id=s.id and m.line_id=l.id and exists(select 1 from shipment_return_items r
          where r.shipment_id=s.id and r.invoice_line_id=l.id and r.source_movement_id=p.id and r.good_quantity*l.factor=m.delta))
        or exists(select 1 from delivery_sales_return_lines rl join delivery_sales_returns r on r.id=rl.return_id
          where r.kind='CUSTOMER_RETURN' and r.shipment_id=s.id and r.id=m.document_id and rl.id=m.line_id
            and rl.invoice_line_id=l.id and rl.source_movement_id=p.id and rl.quantity_base=m.delta)
      )))
  `.execute(db);
  return new Map(rows.map(({movementId,...source})=>[movementId,source]));
}