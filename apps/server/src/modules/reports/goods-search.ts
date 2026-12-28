import {sql,type RawBuilder} from 'kysely';

/** Match a SKU or name as typed: case and Vietnamese accents are ignored, % and _ are plain text. */
export function goodsMatch(input:string|undefined,sku:RawBuilder<unknown>,name:RawBuilder<unknown>){
 const term=(input??'').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
 if(!term)return sql<boolean>`true`;
 const pattern='%'+term.replace(/[\\%_]/g,c=>'\\'+c)+'%';
 const folded=(value:RawBuilder<unknown>)=>sql`translate(normalize(lower(${value}),NFD),'đ̛̣̀́̉̃̂̆','d')`;
 return sql<boolean>`(${folded(sku)} like ${pattern} or ${folded(name)} like ${pattern})`;
}
