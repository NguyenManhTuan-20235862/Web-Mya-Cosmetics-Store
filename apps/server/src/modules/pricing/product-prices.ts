import { z } from 'zod';
import type { Kysely, Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';

const uuid = z.uuid().toLowerCase();
const price = z.number().int().min(0).max(999_999_999_999);
export const priceListQuery = z.strictObject({ activeOnly: z.enum(['true','false']).optional() });
export const createPriceListSchema = z.strictObject({
  name: z.string().max(400).transform(value => value.normalize('NFC').trim().replace(/\s+/gu,' '))
    .pipe(z.string().min(1).max(100).refine(value => !/[\p{Cc}\p{Cs}]/u.test(value))),
  active: z.boolean().default(false),
  startsAt: z.iso.datetime({ offset:true }).optional(),
  endsAt: z.iso.datetime({ offset:true }).optional(),
});
export const specialPricesSchema = z.array(z.strictObject({
  priceListId: uuid, unitId: uuid, priceVnd: price, expectedPriceVnd: price.nullable(),
})).min(1).max(100).refine(rows =>
  new Set(rows.map(row => row.priceListId + '/' + row.unitId)).size === rows.length, 'Mỗi bảng và đơn vị chỉ nhập một giá');
type Entries = z.infer<typeof specialPricesSchema>;
const columns = ['id','name','active','starts_at as startsAt','ends_at as endsAt'] as const;
const conflict = () => new Problem(409,'PRICE_CHANGED','Giá bảng đã thay đổi. Hãy tải lại bảng giá và nhập lại giá muốn lưu.');

export async function listSalePriceLists(db: Kysely<Schema>, activeOnly: boolean) {
  const now = new Date();
  return db.selectFrom('sale_price_lists').select(columns)
    .$if(activeOnly,q => q.where('active','=',true).where('starts_at','<=',now).where('ends_at','>',now))
    .orderBy('name').orderBy('id').execute();
}

export async function createSalePriceList(db: Kysely<Schema>, actor: string, input: z.infer<typeof createPriceListSchema>) {
  const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
  const endsAt = input.endsAt ? new Date(input.endsAt) : new Date(startsAt);
  if (!input.endsAt) endsAt.setUTCFullYear(endsAt.getUTCFullYear()+1);
  if (!(startsAt < endsAt)) throw new Problem(422,'INVALID_PRICE_LIST_DATES','Thời điểm kết thúc phải sau thời điểm bắt đầu');
  try {
    return await db.transaction().execute(async trx => {
      const row = await trx.insertInto('sale_price_lists').values({
        name:input.name,active:input.active,starts_at:startsAt,ends_at:endsAt,created_by:actor,
      }).returning(columns).executeTakeFirstOrThrow();
      await trx.insertInto('audit_logs').values({
        actor_id:actor,action:'price_list.create',entity_id:row.id,
        details:JSON.stringify({ name:row.name,active:row.active,startsAt,endsAt }),
      }).execute();
      return row;
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === '23505') {
      throw new Problem(409,'PRICE_LIST_DUPLICATE','Tên bảng giá đã tồn tại');
    }
    throw error;
  }
}
export async function readSpecialPrices(db: Kysely<Schema>, productId:string, canSeeInactive:boolean) {
  const product = await db.selectFrom('products').select('id').where('id','=',productId)
    .$if(!canSeeInactive,q=>q.where('active','=',true)).executeTakeFirst();
  if (!product) throw new Problem(404,'PRODUCT_NOT_FOUND','Không tìm thấy hàng hóa');
  const now = new Date();
  const rows = await db.selectFrom('sale_price_overrides as p')
    .innerJoin('sale_price_lists as l','l.id','p.price_list_id')
    .select(['p.price_list_id as priceListId','p.unit_id as unitId','p.price_vnd'])
    .where('p.product_id','=',productId).where('l.active','=',true)
    .where('l.starts_at','<=',now).where('l.ends_at','>',now)
    .orderBy('p.price_list_id').orderBy('p.unit_id').execute();
  return rows.map(({price_vnd,...row})=>({ ...row,priceVnd:Number(price_vnd) }));
}
// Called only by SKU create/update after product-unit updates, within that same transaction.
export async function saveSpecialPrices(trx: Transaction<Schema>, actor:string, productId:string, input:Entries) {
  const listIds=[...new Set(input.map(row=>row.priceListId))];
  const unitIds=[...new Set(input.map(row=>row.unitId))];
  const now=new Date();
  const lists=await trx.selectFrom('sale_price_lists').select('id').where('id','in',listIds)
    .where('active','=',true).where('starts_at','<=',now).where('ends_at','>',now).orderBy('id').forShare().execute();
  if (lists.length!==listIds.length) throw new Problem(409,'PRICE_LIST_UNAVAILABLE','Bảng giá không còn hiệu lực. Hãy tải lại.');
  const units=await trx.selectFrom('product_units').select('unit_id').where('product_id','=',productId)
    .where('unit_id','in',unitIds).where('active','=',true).where('direct_sale','=',true).orderBy('unit_id').forShare().execute();
  if (units.length!==unitIds.length) throw new Problem(422,'PRICE_UNIT_INVALID','Chỉ đặt giá bảng cho đơn vị đang dùng và được bán trực tiếp');
  const saved=await trx.selectFrom('sale_price_overrides').select(['price_list_id','unit_id','price_vnd'])
    .where('product_id','=',productId).where('price_list_id','in',listIds).where('unit_id','in',unitIds).execute();
  const before=new Map(saved.map(row=>[row.price_list_id+'/'+row.unit_id,Number(row.price_vnd)]));
  const rows=input.map(row=>{
    const old=before.get(row.priceListId+'/'+row.unitId)??null;
    if(old!==row.expectedPriceVnd) throw conflict();
    return {...row,old};
  }).filter(row=>row.old!==row.priceVnd);
  if(!rows.length)return;
  await trx.insertInto('sale_price_overrides').values(rows.map(row=>({
    price_list_id:row.priceListId,product_id:productId,unit_id:row.unitId,price_vnd:String(row.priceVnd),
  }))).onConflict(c=>c.columns(['price_list_id','product_id','unit_id']).doUpdateSet(eb=>({price_vnd:eb.ref('excluded.price_vnd')}))).execute();
  await trx.insertInto('audit_logs').values({actor_id:actor,action:'product.special_prices',entity_id:productId,
    details:JSON.stringify(rows.map(({priceListId,unitId,priceVnd,old})=>({priceListId,unitId,before:old,after:priceVnd}))) }).execute();
}
