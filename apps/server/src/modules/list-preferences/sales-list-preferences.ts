import { sql, type Kysely } from 'kysely';
import { z } from 'zod';
import type { SalesDirectory, Schema } from '../../platform/db.js';
import {shipmentScope,shipmentOwner} from '../identity/sales-document-scope.js';
import { Problem } from '../../platform/problem.js';
import { hasPermission, requireAdmin, requirePermissions, type Access } from '../identity/permissions.js';

export const salesDirectoryInput = z.enum(['BOOKING','INVOICE','RETURN','SHIPMENT','CASHBOOK','CUSTOMER']);
export const columnPreferenceInput = z.union([
  z.strictObject({ reset: z.literal(true) }),
  z.strictObject({ columns: z.array(z.string().min(1).max(64)).min(1).max(32)
    .refine(values => new Set(values).size === values.length, 'Mỗi cột chỉ được chọn một lần.') }),
]);
export const starPreferenceInput = z.strictObject({ starred: z.boolean() });

type Actor = Access & { id: string };
type Column = { key: string; permissions?: readonly string[]; adminOnly?: true };
const column = (key: string, ...permissions: string[]): Column => ({key, permissions});
const admin = (key: string): Column => ({key, adminOnly: true});
// Star and row-selection are controls, not hideable data columns. Only actual sources are listed; unavailable or deferred defaults are deliberately omitted.
const definitions: Record<SalesDirectory,{columns: readonly Column[];defaults:readonly string[]}> = {
  BOOKING: {
    columns: ['code','status','createdAt','creator','sellerName','note','originOrderCode','totalVnd','hasDeposit'].map(key => column(key))
      .concat(column('customer','customer.view'),column('customerCode','customer.view'), column('primaryPhone','customer.view','customer.sensitive.view'),
        column('shippingAddress','customer.view','customer.sensitive.view'),admin('paidVnd'),admin('paymentMethods')),
    defaults: ['code','createdAt','customerCode','customer','totalVnd','paidVnd','status'],
  },
  INVOICE: {
    columns: ['code','status','completedAt','sellerName','customerCode','customerName','totalVnd','createdByName','paymentMethods','priceListName','grossVnd','discountVnd','goodsVnd','shippingVnd','sourceKind'].map(key => column(key))
      .concat(column('bookingCode','booking.view','booking.view.others'),column('note','customer.sensitive.view'),admin('receivableVnd'),admin('hasReturn'),admin('returnCodes'),admin('paidVnd'),admin('shipmentCode'),admin('shipmentState'),admin('provinceCode'),admin('wardCode')),
    defaults: ['code','completedAt','returnCodes','customerCode','customerName','grossVnd','discountVnd','goodsVnd','paidVnd'],
  },
  RETURN: {
    columns: ['code','status','invoiceCode','completedAt','sellerName','createdByName','sourceKind','customerCode','customerName','returnValueVnd','note'].map(key => column(key)).concat(admin('paidRefundVnd')),
    defaults: ['code','sellerName','completedAt','customerCode','customerName','returnValueVnd','paidRefundVnd','status'],
  },
  SHIPMENT: {
    columns: ['code','invoiceCode','state','invoiceStatus','createdAt','sellerName','assigneeName','creatorName','province','ward','hasCod','priceListName','totalVnd','shippingVnd','codVnd'].map(key => column(key)),
    defaults: ['code','invoiceCode','state','createdAt','codVnd','shippingVnd','sellerName','assigneeName'],
  },
  CASHBOOK: {
    columns: ['code','postedAt','accountName','amountVnd','sourceKind','sourceCode','categoryName','counterparty','note','cancelled','creatorName','accounted'].map(key => column(key)),
    defaults: ['code','postedAt','categoryName','counterparty','amountVnd'],
  },
  CUSTOMER: {
    columns: ['code','name','active','createdAt','creatorName'].map(key => column(key))
      .concat(column('primaryPhone','customer.sensitive.view'),column('email','customer.sensitive.view'),admin('debtVnd')),
    defaults: ['code','name','primaryPhone','debtVnd'],
  },
};

// These checks deliberately mirror each existing directory's read authority.
// The delivery invoice/return sources remain Admin-only, even when visible in
// the unified lists. Preferences never grant permission to view any field.
export function requireDirectoryAccess(actor: Actor, directory: SalesDirectory) {
  switch(directory) {
    case 'BOOKING':
      requirePermissions(actor,'booking.view','product.view','product.saleprice.view');
      break;
    case 'INVOICE':
      requirePermissions(actor,'invoice.view','product.view','product.saleprice.view','customer.view','finance.revenue.view');
      break;
    case 'CUSTOMER':
      requirePermissions(actor,'customer.view');
      break;
    case 'RETURN': requirePermissions(actor,'sales_return.view','invoice.view');break;
    case 'SHIPMENT': requirePermissions(actor,'shipment.view','invoice.view');break;
    case 'CASHBOOK':
      requireAdmin(actor);
  }
}

function preferenceColumns(actor: Actor, directory: SalesDirectory) {
  requireDirectoryAccess(actor,directory);
  const definition = definitions[directory];
  const availableColumns = definition.columns.filter(c =>
    (!c.adminOnly || actor.role === 'ADMIN') &&
    (c.permissions ?? []).every(permission => hasPermission(actor,permission))).map(c => c.key);
  const defaultColumns = definition.defaults.filter(key => availableColumns.includes(key));
  // Every directory has at least one non-restricted default column (code).
  return { availableColumns, defaultColumns };
}

export async function readColumnPreference(db: Kysely<Schema>, actor: Actor, directory: SalesDirectory) {
  const {availableColumns,defaultColumns} = preferenceColumns(actor,directory);
  const saved = await db.selectFrom('sales_list_column_preferences').select('visible_columns')
    .where('directory','=',directory).where('user_id','=',actor.id).executeTakeFirst();
  // Re-evaluate on each request; a previous preference cannot preserve a
  // sensitive column once permissions are revoked.
  const visible = saved?.visible_columns.filter(key => availableColumns.includes(key)) ?? [];
  const columns = [...new Set(visible)];
  return {columns:columns.length?columns:defaultColumns,availableColumns,defaultColumns};
}

export async function writeColumnPreference(db: Kysely<Schema>, actor: Actor, directory: SalesDirectory, input:z.infer<typeof columnPreferenceInput>) {
  const {availableColumns,defaultColumns} = preferenceColumns(actor,directory);
  if ('reset' in input) {
    await db.deleteFrom('sales_list_column_preferences').where('directory','=',directory).where('user_id','=',actor.id).execute();
    return {columns:defaultColumns,availableColumns,defaultColumns};
  }
  if(input.columns.some(key => !definitions[directory].columns.some(c => c.key===key)))
    throw new Problem(422,'INVALID_INPUT','Cột không hợp lệ.');
  if(input.columns.some(key=>!availableColumns.includes(key)))
    throw new Problem(403,'FORBIDDEN','Bạn chưa được cấp quyền xem cột này.');
  await db.insertInto('sales_list_column_preferences').values({user_id:actor.id,directory,visible_columns:input.columns})
    .onConflict(conflict => conflict.columns(['user_id','directory']).doUpdateSet({visible_columns:input.columns})).execute();
  return {columns:input.columns,availableColumns,defaultColumns};
}

async function requireVisibleDocument(db: Kysely<Schema>, actor: Actor, directory: SalesDirectory, id:string) {
  requireDirectoryAccess(actor,directory);
  const ownerBooking = hasPermission(actor,'booking.view.others')?sql`true`:sql`created_by=${actor.id}`;
  const ownerInvoice = hasPermission(actor,'invoice.view.others')?sql`true`:sql`created_by=${actor.id}`;
  const candidate = {
    BOOKING: sql`select id from bookings where id=${id} and ${ownerBooking}`,
    INVOICE: sql`select id from sales_pos_invoices where id=${id} and ${ownerInvoice}
       ${hasPermission(actor,'shipment.view')?sql`union all select i.id from delivery_invoices i join shipments s on s.invoice_id=i.id where i.id=${id} and ${shipmentScope(shipmentOwner(actor))}`:sql``}`,
    RETURN: sql`select r.id from sales_pos_returns r join sales_pos_invoices i on i.id=r.invoice_id where r.id=${id} and (${hasPermission(actor,'invoice.view.others')} or i.created_by=${actor.id}) ${hasPermission(actor,'shipment.view')?sql`union all select r.id from delivery_sales_returns r join shipments s on s.id=r.shipment_id join delivery_invoices i on i.id=s.invoice_id where r.id=${id} and ${shipmentScope(shipmentOwner(actor))}`:sql``}`,
    SHIPMENT: sql`select s.id from shipments s join delivery_invoices i on i.id=s.invoice_id where s.id=${id} and ${shipmentScope(shipmentOwner(actor))}`,
    CASHBOOK: sql`select id from cashbook_cash_entries where id=${id}`,
    CUSTOMER: sql`select id from customers where id=${id}`,
  }[directory];
  const {rows:[result]} = await sql<{visible:boolean}>`select exists(${candidate}) as visible`.execute(db);
  if(!result?.visible) throw new Problem(404,'DOCUMENT_NOT_FOUND','Không tìm thấy chứng từ hoặc khách hàng.');
}

export async function readStarPreference(db:Kysely<Schema>, actor:Actor, directory:SalesDirectory,id:string) {
  return db.transaction().setIsolationLevel('repeatable read').setAccessMode('read only').execute(async trx=>{
    await requireVisibleDocument(trx,actor,directory,id);
    const star = await trx.selectFrom('sales_list_stars').select('document_id')
      .where('user_id','=',actor.id).where('directory','=',directory).where('document_id','=',id).executeTakeFirst();
    return {starred:Boolean(star)};
  });
}

export async function writeStarPreference(db:Kysely<Schema>, actor:Actor, directory:SalesDirectory,id:string,starred:boolean) {
  return db.transaction().execute(async trx=>{
    await requireVisibleDocument(trx,actor,directory,id);
    if(starred) {
      await trx.insertInto('sales_list_stars').values({user_id:actor.id,directory,document_id:id,starred_at:new Date()})
        .onConflict(conflict=>conflict.columns(['user_id','directory','document_id']).doNothing()).execute();
    } else {
      await trx.deleteFrom('sales_list_stars').where('user_id','=',actor.id).where('directory','=',directory)
        .where('document_id','=',id).execute();
    }
    return {starred};
  });
}
