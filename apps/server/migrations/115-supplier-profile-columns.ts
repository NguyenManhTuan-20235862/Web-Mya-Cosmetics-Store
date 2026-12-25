import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table suppliers add column province_code text,
      add column ward_code text,
      add column created_by uuid references users(id),
      add constraint supplier_area_shape check (
        (province_code is null or province_code ~ '^[0-9]{2}$') and
        (ward_code is null or (province_code is not null and ward_code ~ '^[0-9]{5}$')));
    alter table supplier_list_column_preferences add column finance_columns_configured boolean not null default false;
    alter table supplier_list_column_preferences drop constraint supplier_list_column_preferences_visible_columns_check;
    alter table supplier_list_column_preferences add constraint supplier_list_column_preferences_visible_columns_check
      check (cardinality(visible_columns) between 1 and 17);
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    do $$ begin
      if exists(select 1 from suppliers where province_code is not null or ward_code is not null or created_by is not null)
        or exists(select 1 from supplier_list_column_preferences where finance_columns_configured or visible_columns && array['province','ward','createdByName','grossVnd','netVnd','debtVnd'])
      then raise exception 'Supplier profile or column data exists; refusing lossy rollback'; end if;
    end $$;
    alter table supplier_list_column_preferences drop constraint supplier_list_column_preferences_visible_columns_check;
    alter table supplier_list_column_preferences add constraint supplier_list_column_preferences_visible_columns_check
      check (cardinality(visible_columns) between 1 and 11);
    alter table supplier_list_column_preferences drop column finance_columns_configured;
    alter table suppliers drop constraint supplier_area_shape, drop column province_code, drop column ward_code, drop column created_by;
  `.execute(db);
}
