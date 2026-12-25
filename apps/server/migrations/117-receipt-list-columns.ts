import { sql, type Kysely } from 'kysely';

// Preserve current saved columns; widen only the preference constraint.
// Down may omit new-only preferences, which safely returns to old defaults.
export async function up(db: Kysely<unknown>) {
  await sql`alter table receipt_list_column_preferences
    drop constraint receipt_list_column_preferences_visible_columns_check,
    add constraint receipt_list_column_preferences_visible_columns_check
      check(cardinality(visible_columns) between 1 and 17)`.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`delete from receipt_list_column_preferences where not (visible_columns && array['code','completedAt','createdAt','supplierCode','supplier','receiverName','createdByName','itemCount','totalMinor','note','status']::text[])`.execute(db);
  await sql`update receipt_list_column_preferences p set visible_columns = array(
    select k from unnest(p.visible_columns) with ordinality as c(k,n)
    where k = any(array['code','completedAt','createdAt','supplierCode','supplier','receiverName','createdByName','itemCount','totalMinor','note','status']::text[])
    order by n
  )`.execute(db);
  await sql`alter table receipt_list_column_preferences
    drop constraint receipt_list_column_preferences_visible_columns_check,
    add constraint receipt_list_column_preferences_visible_columns_check
      check(cardinality(visible_columns) between 1 and 11)`.execute(db);
}
