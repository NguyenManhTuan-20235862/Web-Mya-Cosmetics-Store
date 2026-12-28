import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>){
  await sql`create table staff_mfa_policy(
    singleton boolean primary key default true check(singleton),
    required boolean not null default false,
    version integer not null default 1 check(version>=1),
    sync_pending boolean not null default false
  );
  insert into staff_mfa_policy default values;
  alter table users add column security_sync_pending text check(security_sync_pending in ('MFA_RESET','LOGOUT'))`.execute(db);
}
export async function down(db:Kysely<unknown>){
  await sql`lock table staff_mfa_policy,users in access exclusive mode`.execute(db);
  const {rows:[row]}=await sql<{present:boolean}>`select exists(select 1 from staff_mfa_policy where required or version>1 or sync_pending)
    or exists(select 1 from users where security_sync_pending is not null) present`.execute(db);
  if(row?.present)throw Error('Staff MFA policy/revocation history exists; recover via operator runbook before rollback');
  await sql`alter table users drop column security_sync_pending;drop table staff_mfa_policy`.execute(db);
}
