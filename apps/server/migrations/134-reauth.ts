import {sql,type Kysely} from 'kysely';
export async function up(db:Kysely<unknown>){
 await sql`create table reauth_flows(
  state_hash text primary key, token_hash text unique not null,
  session_hash text not null references sessions(token_hash) on delete cascade,
  user_id uuid not null references users(id), purpose text not null,
  verifier text not null, nonce text not null, issued_at timestamptz not null,
  expires_at timestamptz not null, status text not null check(status in ('PENDING','VERIFYING','VERIFIED','FAILED'))
 ); create index reauth_flows_expiry on reauth_flows(expires_at);`.execute(db);
}
export async function down(db:Kysely<unknown>){await sql`drop table reauth_flows`.execute(db);}
