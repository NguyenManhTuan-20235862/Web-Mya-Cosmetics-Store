import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table documents
      alter column receipt_id drop not null,
      add column purchase_return_id uuid unique references purchase_returns(id),
      add column staff_object_key text,
      add constraint document_single_source check ((receipt_id is null) <> (purchase_return_id is null)),
      add constraint document_staff_pdf_scope check (
        (purchase_return_id is not null or staff_object_key is null)
        and (purchase_return_id is null or status <> 'READY' or staff_object_key is not null)
      );
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table documents in access exclusive mode;
    do $$ begin
      if exists (select 1 from documents where purchase_return_id is not null) then
        raise exception 'Cannot remove recorded purchase return PDFs';
      end if;
    end $$;
    alter table documents drop constraint document_single_source, drop constraint document_staff_pdf_scope,
      drop column purchase_return_id, drop column staff_object_key, alter column receipt_id set not null;
  `.execute(db);
}
