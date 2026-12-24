import {sql,type Kysely} from 'kysely';

// Mutable metadata is separate from immutable accounting/source rows.
export async function up(db:Kysely<unknown>){
  await sql`create table sales_document_metadata (
    directory text not null check(directory in ('INVOICE','RETURN','SHIPMENT','CASHBOOK')),
    document_id uuid not null,
    note text check(note is null or char_length(note)<=500),
    version integer not null check(version>0),
    updated_at timestamptz not null default now(),
    primary key(directory,document_id)
  )`.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`lock table sales_document_metadata in access exclusive mode;
    do $$ begin if exists(select 1 from sales_document_metadata) then
      raise exception 'Document metadata history exists; preserve edits'; end if; end $$;
    drop table sales_document_metadata`.execute(db);
}
