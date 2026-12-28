import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {makeDb} from '../../apps/server/src/platform/db.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {changeStaffMfaPolicy,enforceStaffMfaAtLogin,readStaffMfaPolicy,revokeStaffSecurity} from '../../apps/server/src/modules/identity/staff-security.js';
import {createStaff,resetStaffPassword,setStaffActive,staffCreateInput} from '../../apps/server/src/modules/identity/staff-accounts.js';
import type {StaffProvider} from '../../apps/server/src/modules/identity/staff-provider.js';

const schema='stage178_mfa_'+randomUUID().replaceAll('-',''),issuer='http://127.0.0.1:58082/realms/sample';
let root:ReturnType<typeof makeDb>,db:ReturnType<typeof makeDb>;
let owner:{id:string;role:'ADMIN'},staff:string,staffSubject:string,inactive:string;
let syncFailure=false,resetFailure=false,logoutFailure=false;
const state=new Map<string,{otp:boolean;recovery:boolean}>();
const provision=vi.fn(async(_subject:string,_required:boolean)=>{if(syncFailure)throw Error('synthetic provider unavailable');});
const logout=vi.fn(async(_subject:string)=>{if(logoutFailure)throw Error('synthetic network error');});
const reset=vi.fn(async(subject:string)=>{if(resetFailure)throw Error('synthetic network error');state.set(subject,{otp:false,recovery:false});});
const provider:StaffProvider={issuer,create:vi.fn(async()=>randomUUID()),remove:vi.fn(async()=>{}),
  setEnabled:vi.fn(async()=>{}),resetPassword:vi.fn(async()=>{}),nativeMfaReady:vi.fn(async()=>{}),
  mfaStatus:async subject=>state.get(subject)??{otp:false,recovery:false},setMfaRequired:provision,
  resetMfa:reset,logoutEverywhere:logout};
async function user(role:'ADMIN'|'STAFF',active=true){
  const subject=randomUUID(),id=(await db.insertInto('users').values({issuer,subject,display_name:'Synthetic '+role,role,active}).returning('id').executeTakeFirstOrThrow()).id;
  return {id,subject};
}
async function session(id:string){await db.insertInto('sessions').values({user_id:id,token_hash:randomUUID(),expires_at:new Date(Date.now()+600_000)}).execute();}
async function sessions(id:string){return (await db.selectFrom('sessions').select('user_id').where('user_id','=',id).execute()).length;}
beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only isolated loopback *_test');
  root=makeDb(url.href);await root.schema.createSchema(schema).execute();url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);await migrate(db,schema);
  const admin=await user('ADMIN');owner={id:admin.id,role:'ADMIN'};state.set(admin.subject,{otp:false,recovery:false});
  const target=await user('STAFF');staff=target.id;staffSubject=target.subject;inactive=(await user('STAFF',false)).id;
  await session(staff);await session(staff);await session(owner.id);
},90000);
afterAll(async()=>{await db?.destroy();if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}});

it('178.5 policy defaults off, Admin recovery mandatory, global pending fails closed, retry syncs and new Staff cannot bypass enrollment',async()=>{
  expect(await readStaffMfaPolicy(db)).toEqual({required:false,version:1,syncPending:false});
  await expect(changeStaffMfaPolicy(db,{id:staff,role:'STAFF'},provider,{required:true,expectedVersion:1})).rejects.toMatchObject({status:403});
  await expect(changeStaffMfaPolicy(db,owner,provider,{required:true,expectedVersion:1})).rejects.toMatchObject({code:'ADMIN_MFA_RECOVERY_REQUIRED'});
  const admin=await db.selectFrom('users').select('subject').where('id','=',owner.id).executeTakeFirstOrThrow();
  state.set(admin.subject,{otp:true,recovery:true});
  syncFailure=true;
  await expect(changeStaffMfaPolicy(db,owner,provider,{required:true,expectedVersion:1})).rejects.toMatchObject({status:503});
  expect(await sessions(staff)).toBe(0);expect(await sessions(owner.id)).toBe(1);
  expect(await readStaffMfaPolicy(db)).toMatchObject({required:true,version:2,syncPending:true});
  await expect(enforceStaffMfaAtLogin(db,provider,staff)).rejects.toMatchObject({code:'STAFF_SECURITY_SYNC_PENDING'});
  syncFailure=false;
  await expect(changeStaffMfaPolicy(db,owner,provider,{required:true,expectedVersion:1})).rejects.toMatchObject({status:409});
  expect(await changeStaffMfaPolicy(db,owner,provider,{required:true,expectedVersion:2})).toMatchObject({required:true,syncPending:false});
  expect(provision).toHaveBeenCalledWith(staffSubject,true);expect(logout).toHaveBeenCalledWith(staffSubject);
  await expect(enforceStaffMfaAtLogin(db,provider,staff)).rejects.toMatchObject({code:'STAFF_MFA_ENROLLMENT_REQUIRED'});
  state.set(staffSubject,{otp:true,recovery:true});await expect(enforceStaffMfaAtLogin(db,provider,staff)).resolves.toBeUndefined();
  const created=await createStaff(db,owner,provider,staffCreateInput.parse({username:'new-'+randomUUID().slice(0,8),password:randomUUID(),displayName:'Synthetic new Staff'}));
  const subject=(await db.selectFrom('users').select('subject').where('id','=',created.id).executeTakeFirstOrThrow()).subject;
  expect(provision).toHaveBeenCalledWith(subject,true);
  await expect(enforceStaffMfaAtLogin(db,provider,created.id)).rejects.toMatchObject({code:'STAFF_MFA_ENROLLMENT_REQUIRED'});
  const untouched=await db.selectFrom('users').select('security_sync_pending').where('id','=',inactive).executeTakeFirstOrThrow();expect(untouched.security_sync_pending).toBeNull();
});
it('178.6 local revocation precedes native logout and reset, remote failure blocks login until retry, Admin protected',async()=>{
  await session(staff);await session(staff);
  logoutFailure=true;await expect(revokeStaffSecurity(db,owner,provider,staff,'LOGOUT')).rejects.toMatchObject({status:503});
  expect(await sessions(staff)).toBe(0);
  await expect(enforceStaffMfaAtLogin(db,provider,staff)).rejects.toMatchObject({code:'STAFF_SECURITY_SYNC_PENDING'});
  await expect(revokeStaffSecurity(db,owner,provider,staff,'MFA_RESET')).rejects.toMatchObject({status:409});
  logoutFailure=false;expect(await revokeStaffSecurity(db,owner,provider,staff,'LOGOUT')).toEqual({synced:true});
  await session(staff);resetFailure=true;await expect(revokeStaffSecurity(db,owner,provider,staff,'MFA_RESET')).rejects.toMatchObject({status:503});
  expect(await sessions(staff)).toBe(0);await expect(enforceStaffMfaAtLogin(db,provider,staff)).rejects.toMatchObject({code:'STAFF_SECURITY_SYNC_PENDING'});
  resetFailure=false;expect(await revokeStaffSecurity(db,owner,provider,staff,'MFA_RESET')).toEqual({synced:true});
  expect(reset).toHaveBeenCalledWith(staffSubject);await expect(enforceStaffMfaAtLogin(db,provider,staff)).rejects.toMatchObject({code:'STAFF_MFA_ENROLLMENT_REQUIRED'});
  await expect(revokeStaffSecurity(db,owner,provider,owner.id,'LOGOUT')).rejects.toMatchObject({status:403});expect(await sessions(owner.id)).toBe(1);
  const audit=await db.selectFrom('audit_logs').select('action').where('entity_id','=',staff).execute();
  expect(audit.map(row=>row.action)).toContain('security.staff_operation_sync_failed');expect(audit.map(row=>row.action)).toContain('security.staff_operation_synced');
});
it('178.6 Admin password reset and inactive paths revoke every Store session and invoke Keycloak provider',async()=>{
  const created=await createStaff(db,owner,provider,staffCreateInput.parse({username:'pw-'+randomUUID().slice(0,8),password:randomUUID(),displayName:'Synthetic password Staff'}));
  const subject=(await db.selectFrom('users').select('subject').where('id','=',created.id).executeTakeFirstOrThrow()).subject;
  await session(created.id);await session(created.id);
  const password=randomUUID();await resetStaffPassword(db,owner,provider,created.id,{password});expect(await sessions(created.id)).toBe(0);
  expect(provider.resetPassword).toHaveBeenCalledWith(subject,password);
  await session(created.id);await setStaffActive(db,owner,provider,created.id,{active:false});
  expect(await sessions(created.id)).toBe(0);expect(provider.setEnabled).toHaveBeenCalledWith(subject,false);
});
