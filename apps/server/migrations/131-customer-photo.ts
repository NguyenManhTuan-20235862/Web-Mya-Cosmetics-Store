import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
  await sql`alter table customers add column photo_id uuid unique,
    add column photo_type text,
    add constraint customer_photo_pair check (
      (photo_id is null and photo_type is null) or
      (photo_id is not null and photo_type is not null and photo_type in ('image/jpeg','image/png','image/webp'))
    )`.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`lock table customers in access exclusive mode`.execute(db);
  const {rows:[row]}=await sql<{present:boolean}>`select exists(select 1 from customers where photo_id is not null) present`.execute(db);
  if(row?.present)throw Error('Customer photos exist; retain private image references');
  await sql`alter table customers drop constraint customer_photo_pair,drop column photo_type,drop column photo_id`.execute(db);
}
