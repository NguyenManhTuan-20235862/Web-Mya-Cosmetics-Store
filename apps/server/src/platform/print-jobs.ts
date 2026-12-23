import {createHash,randomUUID} from 'node:crypto';
import {sql,type Kysely} from 'kysely';
import type {Logger} from 'pino';
import type {Schema} from './db.js';
import type {Storage} from './storage.js';
import {readLogoAsset} from '../modules/store-profile/store-logo.js';
import {renderPrintPdf} from '../modules/documents/print-pdf.js';

const maxAttempts=5;
export async function processPrintJob(db:Kysely<Schema>,storage:Storage,log:Pick<Logger,'error'>) {
  const job=await db.transaction().execute(async trx=>{
    const row=await trx.selectFrom('print_documents').selectAll().where(eb=>eb.or([
      eb.and([eb('status','=','PENDING'),eb('run_at','<=',sql<Date>`now()`)]),
      eb.and([eb('status','=','RUNNING'),eb('lease_until','<=',sql<Date>`now()`)]),
    ])).orderBy('run_at').orderBy('id').forUpdate().skipLocked().limit(1).executeTakeFirst();
    if(!row)return;
    if(row.attempts>=maxAttempts){
      await trx.updateTable('print_documents').set({status:'FAILED',lease_until:null,claim_token:null}).where('id','=',row.id).execute();
      return;
    }
    return trx.updateTable('print_documents').set({status:'RUNNING',attempts:row.attempts+1,
      claim_token:randomUUID(),lease_until:sql<Date>`now()+interval '3 minutes'`}).where('id','=',row.id).returningAll().executeTakeFirstOrThrow();
  });
  if(!job?.claim_token)return false;
  try{
    const logo=job.brand_logo_asset_id?await readLogoAsset(db,storage,job.brand_logo_asset_id):undefined;
    const bytes=await renderPrintPdf(job.kind,job.format,job.snapshot,logo);
    const hash=createHash('sha256').update(bytes).digest('hex');
    const key='print-documents/'+job.id+'/'+hash+'.pdf';
    await storage.putPdf(key,bytes);
    await db.updateTable('print_documents').set({status:'READY',object_key:key,sha256:hash,claim_token:null,lease_until:null})
      .where('id','=',job.id).where('claim_token','=',job.claim_token).execute();
  }catch(error){
    log.error({documentId:job.id,attempt:job.attempts,errorType:error instanceof Error?error.name:'Unknown'},'Print job failed');
    await db.updateTable('print_documents').set({status:job.attempts<maxAttempts?'PENDING':'FAILED',
      run_at:new Date(Date.now()+Math.min(60_000,2**job.attempts*1000)),lease_until:null,claim_token:null})
      .where('id','=',job.id).where('claim_token','=',job.claim_token).execute();
  }
  return true;
}
