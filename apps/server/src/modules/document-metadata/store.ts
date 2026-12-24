import {sql,type Transaction} from 'kysely';
import type {Schema} from '../../platform/db.js';
export type MetadataDirectory=Schema['sales_document_metadata']['directory'];
export async function saveMetadata(trx:Transaction<Schema>,directory:MetadataDirectory,id:string,note:string|null){
  const {rows:[saved]}=await sql<{version:number}>`insert into sales_document_metadata(directory,document_id,note,version) values(${directory},${id},${note},1)
    on conflict(directory,document_id) do update set note=excluded.note,version=sales_document_metadata.version+1,updated_at=now() returning version`.execute(trx);
  return saved!.version;
}
// Source row (shipment first, then invoice) must be locked by caller.
export async function bumpMetadata(trx:Transaction<Schema>,directory:MetadataDirectory,id:string){
  await sql`insert into sales_document_metadata(directory,document_id,note,version) values(${directory},${id},null,1)
    on conflict(directory,document_id) do update set version=sales_document_metadata.version+1,updated_at=now()`.execute(trx);
}
