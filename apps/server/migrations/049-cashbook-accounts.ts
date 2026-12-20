import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table cashbook_cash_accounts alter column warehouse_id drop not null,
      add column kind text not null default 'CASH',
      add column bank_code text, add column bank_number text, add column holder text,
      add column note text not null default '', add column is_default boolean not null default false,
      add column version int not null default 1 check (version > 0),
      add column created_at timestamptz,
      add constraint cashbook_account_shape check (
        (kind='CASH' and warehouse_id is not null and bank_code is null and bank_number is null and holder is null and not is_default)
        or (kind='BANK' and warehouse_id is null and bank_code is not null and bank_code ~ '^[A-Z0-9]{2,18}$'
          and bank_number is not null and bank_number ~ '^[0-9]{4,34}$' and holder is not null and btrim(holder)<>''
          and (not is_default or active)));
    create unique index cashbook_bank_identity on cashbook_cash_accounts(bank_code,bank_number) where kind='BANK';
    create unique index cashbook_bank_default on cashbook_cash_accounts(is_default) where kind='BANK' and is_default;
    create table cashbook_operations (
      actor_id uuid not null references users(id), action text not null, request_id uuid not null,
      fingerprint text not null, result jsonb not null, primary key(actor_id,action,request_id)
    );
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table cashbook_cash_accounts,cashbook_operations in access exclusive mode;
    do $$ begin
      if exists(select 1 from cashbook_operations)
        or exists(select 1 from cashbook_cash_accounts where created_at is not null or kind<>'CASH' or version<>1)
      then raise exception 'Cashbook settings or operations exist; keep the schema'; end if;
    end $$;
    drop table cashbook_operations;
    drop index cashbook_bank_identity, cashbook_bank_default;
    alter table cashbook_cash_accounts drop constraint cashbook_account_shape,
      drop column kind, drop column bank_code, drop column bank_number, drop column holder, drop column note,
      drop column is_default, drop column version, drop column created_at, alter column warehouse_id set not null;
  `.execute(db);
}
