import { z } from 'zod';
import { sql, type Kysely, type Transaction } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { Problem } from '../../platform/problem.js';
import { initialFormulaSchema } from './price-formula.js';

const uuid = z.uuid().toLowerCase();
const price = z.number().int().min(0).max(999_999_999_999);
export const priceListQuery = z.strictObject({ activeOnly: z.enum(['true','false']).optional() });
export const createPriceListSchema = z.strictObject({
  name: z.string().max(400).transform(value => value.normalize('NFC').trim().replace(/\s+/gu,' '))
    .pipe(z.string().min(1).max(100).refine(value => !/[\p{Cc}\p{Cs}]/u.test(value))),
  active: z.boolean().default(false),
  startsAt: z.iso.datetime({ offset:true }).optional(),
  endsAt: z.iso.datetime({ offset:true }).optional(),
  formula: initialFormulaSchema.optional(),
});
export const specialPricesSchema = z.array(z.strictObject({
  priceListId: uuid, unitId: uuid, priceVnd: price, expectedPriceVnd: price.nullable(),
})).min(1).max(100).refine(rows =>
  new Set(rows.map(row => row.priceListId + '/' + row.unitId)).size === rows.length, 'Mỗi bảng và đơn vị chỉ nhập một giá');
type Entries = z.infer<typeof specialPricesSchema>;
const columns = ['id','name','active','starts_at as startsAt','ends_at as endsAt'] as const;
const conflict = () => new Problem(409,'PRICE_CHANGED','Giá bảng đã thay đổi. Hãy tải lại bảng giá và nhập lại giá muốn lưu.');

export async function listSalePriceLists(db: Kysely<Schema>, activeOnly: boolean, showFormula = false) {
  const now = new Date();
  const rows = await db.selectFrom('sale_price_lists').select(columns)
    .$if(showFormula, q => q.select('formula'))
    .$if(activeOnly,q => q.where('active','=',true).where('starts_at','<=',now).where('ends_at','>',now))
    .orderBy('name').orderBy('id').execute();
  return rows.map(({ formula, ...row }) => ({ ...row, ...(formula ? { formula: initialFormulaSchema.parse(formula) } : {}) }));
}

export async function createSalePriceList(db: Kysely<Schema>, actor: string, input: z.infer<typeof createPriceListSchema>) {
  const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
  const endsAt = input.endsAt ? new Date(input.endsAt) : new Date(startsAt);
  if (!input.endsAt) endsAt.setUTCFullYear(endsAt.getUTCFullYear()+1);
  if (!(startsAt < endsAt)) throw new Problem(422,'INVALID_PRICE_LIST_DATES','Thời điểm kết thúc phải sau thời điểm bắt đầu');
  try {
    return await db.transaction().execute(async trx => {
      if (input.formula?.source === 'OTHER_LIST') {
        const source = await trx.selectFrom('sale_price_lists').select('id').where('id', '=', input.formula.listId).executeTakeFirst();
        if (!source) throw new Problem(422, 'PRICE_SOURCE_MISSING', 'Không tìm thấy bảng giá nguồn.');
      }
      const row = await trx.insertInto('sale_price_lists').values({
        name:input.name,active:input.active,starts_at:startsAt,ends_at:endsAt,created_by:actor,
        ...(input.formula ? { formula: JSON.stringify(input.formula) } : {}),
      }).returning(columns).executeTakeFirstOrThrow();
      await trx.insertInto('audit_logs').values({
        actor_id:actor,action:'price_list.create',entity_id:row.id,
        details:JSON.stringify({ name:row.name,active:row.active,startsAt,endsAt, ...(input.formula ? { formula: input.formula } : {}) }),
      }).execute();
      return { ...row, ...(input.formula ? { formula: input.formula } : {}) };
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
// Call while creating a SKU or while holding the SKU write lock, in the same transaction.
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

export const priceListItemsQuery = z.strictObject({
  q: z.string().trim().max(100).default(''),
  membership: z.enum(['all', 'member', 'candidate']).default('all'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export const priceListItemWrite = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('add'), expectedCommonPriceVnd: price }),
  z.strictObject({ action: z.literal('edit'), expectedPriceVnd: price, priceVnd: price }),
]);
const itemPageSize = 25;
const asPrice = (value: string | null) => value === null ? null : Number(value);

export async function listPriceListItems(db: Kysely<Schema>, listId: string, input: z.infer<typeof priceListItemsQuery>) {
  const list = await db.selectFrom('sale_price_lists').select('id').where('id', '=', listId).executeTakeFirst();
  if (!list) throw new Problem(404, 'PRICE_LIST_NOT_FOUND', 'Không tìm thấy bảng giá.');
  const { q, page, membership } = input;
  const rows = await priceItemSelection(db, listId, q, membership)
    .select(['p.id as productId', 'p.sku', 'p.name', 'p.active', 'u.id as unitId', 'u.name as unitName',
      'pu.sale_price_vnd as commonPrice', 'o.price_vnd as specialPrice'])
    .orderBy('p.sku').orderBy('p.id').orderBy('u.id').offset((page - 1) * itemPageSize).limit(itemPageSize + 1).execute();
  return {
    page, hasNext: rows.length > itemPageSize,
    items: rows.slice(0, itemPageSize).map(({ commonPrice, specialPrice, ...item }) => ({
      ...item, commonPriceVnd: asPrice(commonPrice), specialPriceVnd: asPrice(specialPrice),
    })),
  };
}

export function priceItemSelection(db: Kysely<Schema>, listId: string, q: string, membership: 'all' | 'member' | 'candidate') {
  return db.selectFrom('product_units as pu')
    .innerJoin('products as p', 'p.id', 'pu.product_id')
    .innerJoin('units as u', 'u.id', 'pu.unit_id')
    .leftJoin('sale_price_overrides as o', join => join.onRef('o.product_id', '=', 'p.id')
      .onRef('o.unit_id', '=', 'u.id').on('o.price_list_id', '=', listId))
    .where('pu.active', '=', true).where('pu.direct_sale', '=', true)
    .$if(q.length > 0, query => query.where(sql<boolean>`(position(lower(${q}) in lower(p.sku)) > 0
      or position(lower(${q}) in lower(p.name)) > 0)`))
    .$if(membership === 'member', query => query.where('o.price_vnd', 'is not', null))
    .$if(membership === 'candidate', query => query.where('o.price_vnd', 'is', null).where('p.active', '=', true));
}

export async function writePriceListItem(db: Kysely<Schema>, actor: string, priceListId: string,
  productId: string, unitId: string, input: z.infer<typeof priceListItemWrite>) {
  return db.transaction().execute(async trx => {
    // Same SKU lock as the Product form; serializes edits and locks the common-price snapshot.
    const product = await trx.selectFrom('products').select('active').where('id', '=', productId)
      .forNoKeyUpdate().executeTakeFirst();
    if (!product) throw new Problem(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy hàng hóa.');
    if (!product.active) throw new Problem(409, 'PRICE_PRODUCT_INACTIVE', 'Hàng hóa đã ngừng bán. Không được thay giá.');
    let priceVnd: number;
    let expectedPriceVnd: number | null;
    if (input.action === 'add') {
      const configured = await trx.selectFrom('sale_price_lists').select('formula').where('id', '=', priceListId).executeTakeFirst();
      if (configured?.formula) throw new Problem(409, 'PRICE_FORMULA_REQUIRED', 'Bảng có công thức. Hãy xem trước giá và xác nhận.');
      const unit = await trx.selectFrom('product_units').select('sale_price_vnd')
        .where('product_id', '=', productId).where('unit_id', '=', unitId)
        .where('active', '=', true).where('direct_sale', '=', true).forShare().executeTakeFirst();
      if (!unit) throw new Problem(422, 'PRICE_UNIT_INVALID', 'Chỉ thêm đơn vị đang dùng và được bán trực tiếp.');
      if (unit.sale_price_vnd === null) throw new Problem(422, 'PRICE_SOURCE_MISSING', 'Thiếu giá chung của đơn vị.');
      priceVnd = Number(unit.sale_price_vnd);
      if (priceVnd !== input.expectedCommonPriceVnd) throw conflict();
      expectedPriceVnd = null;
    } else {
      ({ priceVnd, expectedPriceVnd } = input);
    }
    await saveSpecialPrices(trx, actor, productId, [{ priceListId, unitId, priceVnd, expectedPriceVnd }]);
    return { priceVnd };
  });
}
