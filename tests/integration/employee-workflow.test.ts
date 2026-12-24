import {createHash,randomUUID} from 'node:crypto';
import {crc32,deflateSync} from 'node:zlib';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {createApp} from '../../apps/server/src/bootstrap/app.js';
import {makeDb} from '../../apps/server/src/platform/db.js';
import type {Config} from '../../apps/server/src/platform/config.js';
import {migrate} from '../../apps/server/src/platform/migrations.js';
import {Storage} from '../../apps/server/src/platform/storage.js';
import {changeEmployeeStatus} from '../../apps/server/src/modules/identity/employee-status.js';
import {changeEmployeeAvatar,employeeAvatar} from '../../apps/server/src/modules/identity/employee-avatar.js';
import {staffCreateInput,staffPasswordInput,createStaff,resetStaffPassword,setStaffActive} from '../../apps/server/src/modules/identity/staff-accounts.js';
import {down as rollback} from '../../apps/server/migrations/063-employee-status-requests.js';

const schema='employee_'+randomUUID().replaceAll('-','');
const origin='http://localhost:5192';
let root:ReturnType<typeof makeDb>;
let db:ReturnType<typeof makeDb>;
let app:Awaited<ReturnType<typeof createApp>>;
let storage:Storage;
let owner:string;
let staff:string;
let ownerEmployee:string;
const cookie:Record<string,string>={};
const issuer='http://127.0.0.1:58022/realms/fixture-employee';
const provider={issuer,create:vi.fn(async()=>randomUUID()),remove:vi.fn(async()=>{}),
  setEnabled:vi.fn(async()=>{}),resetPassword:vi.fn(async()=>{})};

beforeAll(async()=>{
  const url=new URL(process.env.TEST_DATABASE_URL!);
  if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('_test'))throw Error('Only loopback _test databases');
  root=makeDb(url.href);
  await root.schema.createSchema(schema).execute();
  url.searchParams.set('options','-csearch_path='+schema);
  db=makeDb(url.href);
  await migrate(db,schema);
  for(const [role,name] of [['ADMIN','owner'],['STAFF','staff']] as const){
    const user=await db.insertInto('users').values({role,display_name:name,username:name,issuer,subject:randomUUID()}).returning('id').executeTakeFirstOrThrow();
    const token=randomUUID();
    cookie[name]='mya_session='+token;
    await db.insertInto('sessions').values({token_hash:createHash('sha256').update(token).digest('hex'),user_id:user.id,
      expires_at:new Date(Date.now()+900_000)}).execute();
    if(role==='ADMIN')owner=user.id;else staff=user.id;
  }
  ownerEmployee=(await db.insertInto('employees').values({display_name:'Chủ shop thử',user_id:owner}).returning('id').executeTakeFirstOrThrow()).id;
  await db.insertInto('employees').values([
    {display_name:'Đỗ Hội %',user_id:null,phone:'0900123456',email:'staff-fixture@example.test'},
    {display_name:'Đỗ Hoa',user_id:null,active:false},
  ]).execute();
  const config:Config={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports',APP_ORIGIN:origin,API_HOST:'127.0.0.1',PORT:3092,DATABASE_URL:url.href,OIDC_ISSUER:issuer,
    OIDC_CLIENT_ID:'fixture-client',OIDC_CLIENT_SECRET:'fixture-local-only',S3_REGION:'us-east-1',S3_BUCKET:'fixture-employee',
    PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
  storage=new Storage(config);
  app=await createApp(config,db,storage);
  await app.init();
},60_000);

afterAll(async()=>{
  await app?.close();storage?.destroy();await db?.destroy();
  if(root){await root.schema.dropSchema(schema).ifExists().cascade().execute();await root.destroy();}
});

const http=(method:'GET'|'POST'|'PATCH'|'PUT'|'DELETE',url:string,payload?:object,actor='owner',source=origin)=>
  app.inject({method,url,...(payload?{payload}:{}),headers:{origin:source,...(cookie[actor]?{cookie:cookie[actor]}:{})}});
const employee=(displayName:string,code?:string)=>http('POST','/api/v1/employees',{displayName,requestId:randomUUID(),...(code?{code}:{})});

it('protects employee reads/writes, validates origin and does not expose a delete route',async()=>{
  for(const url of ['/api/v1/employees','/api/v1/employees/'+ownerEmployee,'/api/v1/employees/'+ownerEmployee+'/avatar','/api/v1/employee-list-columns']){
    expect((await http('GET',url,undefined,'none')).statusCode).toBe(401);
    expect((await http('GET',url,undefined,'staff')).statusCode).toBe(403);
  }
  expect((await http('POST','/api/v1/employees',{},'staff')).statusCode).toBe(403);
  expect((await http('POST','/api/v1/employees',{},'owner','http://localhost:9999')).statusCode).toBe(403);
  expect((await http('DELETE','/api/v1/employees/'+ownerEmployee)).statusCode).toBe(404);
  expect((await http('GET','/api/v1/employees/'+randomUUID())).statusCode).toBe(404);
});

it('reads genuine active and accountless profiles, treats search literally and exposes only requested fields',async()=>{
  const result=await http('GET','/api/v1/employees?role=none&q=do%20hoi%20%25&pageSize=100');
  expect(result.statusCode).toBe(200);
  expect(result.headers['cache-control']).toBe('no-store');
  const list=result.json();
  expect(list.total).toBe(1);
  expect(list.items[0]).toMatchObject({account:null,code:null,createdAt:null,displayName:'Đỗ Hội %'});
  expect(list.items[0]).not.toHaveProperty('email');
  const page=await http('GET','/api/v1/employees?role=none&status=inactive');
  expect(page.json().items.map((row:{displayName:string})=>row.displayName)).toEqual(['Đỗ Hoa']);
  const detail=await http('GET','/api/v1/employees/'+list.items[0].id);
  expect(detail.json()).toMatchObject({email:'staff-fixture@example.test',createdBy:null});
  expect((await http('GET','/api/v1/employees?q=0900123456&columns=email&columns=code')).json().items[0].email).toBe('staff-fixture@example.test');
  expect((await http('GET','/api/v1/employees?pageSize=99')).statusCode).toBe(422);
});

it('uses stable paging for names and stores column choices only for the authenticated account',async()=>{
  await db.insertInto('employees').values(Array.from({length:12},()=>({display_name:'Trùng ca phân trang',user_id:null}))).execute();
  const get=(page:number)=>http('GET','/api/v1/employees?q=phan%20trang&pageSize=10&page='+page);
  const first=(await get(1)).json(),second=(await get(2)).json();
  expect(first.total).toBe(12);
  expect(first.items).toHaveLength(10);expect(second.items).toHaveLength(2);
  expect(first.items).not.toContainEqual(second.items[0]);
  expect((await get(1)).json()).toEqual(first);
  expect((await http('PUT','/api/v1/employee-list-columns',{columns:['code','notes']})).json().columns).toEqual(['code','notes']);
  expect((await db.selectFrom('employee_list_columns').select('user_id').execute()).map(r=>r.user_id)).toEqual([owner]);
  expect((await http('PUT','/api/v1/employee-list-columns',{columns:['code','code']})).statusCode).toBe(422);
  expect((await http('PUT','/api/v1/employee-list-columns',{columns:[]})).json().columns).toHaveLength(6);
});

it('allocates NV codes atomically, skips reserved and retired codes and preserves UUID on edit',async()=>{
  const manual=await employee('Đặt mã trước','nv000001');expect(manual.statusCode).toBe(201);
  const pair=await Promise.all([employee('Tên trùng'),employee('Tên trùng')]);
  expect(pair.map(r=>r.statusCode)).toEqual([201,201]);
  const rows=pair.map(r=>r.json());
  expect(rows.map(x=>x.code).sort()).toEqual(['NV000002','NV000003']);
  const row=rows[0],path='/api/v1/employees/'+row.id;
  const updated=await http('PATCH',path,{code:'NV-MOI',expectedVersion:row.version,displayName:'Tên sau sửa'});
  expect(updated.json()).toMatchObject({id:row.id,code:'NV-MOI',displayName:'Tên sau sửa',version:row.version+1});
  expect((await employee('Không được tái dùng',row.code)).statusCode).toBe(409);
  expect((await http('PATCH',path,{expectedVersion:row.version,displayName:'Ghi đè'})).statusCode).toBe(409);
  expect((await employee('  ')).statusCode).toBe(422);
});

it('replays profile creation exactly once and rejects the same key with other data',async()=>{
  const input={requestId:randomUUID(),displayName:'Hồ sơ gửi lại',phone:'0900765432'};
  const results=await Promise.all([http('POST','/api/v1/employees',input),http('POST','/api/v1/employees',input)]);
  expect(results.map(r=>r.statusCode)).toEqual([201,201]);
  expect(results[0].json().id).toBe(results[1].json().id);
  expect((await http('POST','/api/v1/employees',{...input,displayName:'Tạo khác'})).statusCode).toBe(409);
});

function png(malformed=false) {
  const chunk=(type:string,data:Buffer)=>{
    const name=Buffer.from(type),length=Buffer.alloc(4),sum=Buffer.alloc(4);
    length.writeUInt32BE(data.length);sum.writeUInt32BE(crc32(Buffer.concat([name,data])));
    return Buffer.concat([length,name,data,sum]);
  };
  const header=Buffer.alloc(13);header.writeUInt32BE(1);header.writeUInt32BE(1,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',malformed?Buffer.from([0,0,0,0]):deflateSync(Buffer.from([0,24,60,90]))),chunk('IEND',Buffer.alloc(0))]);
}

it('validates avatar bytes, keeps versioned private references and preserves the previous image on errors',async()=>{
  const row=(await employee('Có ảnh')).json();
  const files=new Map<string,Buffer>();
  const backend={putImage:async(key:string,bytes:Buffer)=>{files.set(key,bytes);},removeImage:async(key:string)=>{files.delete(key);}};
  const image=png();
  await expect(changeEmployeeAvatar(db,{...storage,...backend} as Storage,owner,row.id,row.version,{bytes:Buffer.alloc(2*1024*1024+1),type:'image/png'}))
    .rejects.toMatchObject({status:413});
  const mocks=Object.assign(Object.create(storage) as Storage,backend,{getImage:async(key:string)=>({
    ContentLength:files.get(key)?.length,Body:{transformToByteArray:async()=>files.get(key)},
  })});
  await expect(changeEmployeeAvatar(db,mocks,owner,row.id,row.version,{bytes:image,type:'image/jpeg'})).rejects.toMatchObject({status:422});
  await expect(changeEmployeeAvatar(db,mocks,owner,row.id,row.version,{bytes:png(true),type:'image/png'})).rejects.toMatchObject({status:422});
  expect(files.size).toBe(0);
  const updated=await changeEmployeeAvatar(db,mocks,owner,row.id,row.version,{bytes:image,type:'image/png'});
  expect(updated.hasAvatar).toBe(true);
  await expect(changeEmployeeAvatar(db,mocks,owner,row.id,row.version)).rejects.toMatchObject({status:409});
  expect((await employeeAvatar(db,mocks,row.id)).bytes).toEqual(image);
  expect((await changeEmployeeAvatar(db,mocks,owner,row.id,updated.version)).hasAvatar).toBe(false);
  expect(files.size).toBe(0);
});

it('shares Staff provisioning, enforces 15 characters and fails closed on reset when the provider is unavailable',async()=>{
  expect(staffPasswordInput.safeParse({password:'x'.repeat(14)}).success).toBe(false);
  expect(staffPasswordInput.safeParse({password:'x'.repeat(15)}).success).toBe(true);
  const actor={id:owner,role:'ADMIN' as const};
  const password=randomUUID();
  const name='employee-'+randomUUID().slice(0,8);
  const account=await createStaff(db,actor,provider,staffCreateInput.parse({username:name,displayName:'Cấp từ thiết lập',password}));
  expect((await db.selectFrom('employees').select('code').where('id','=',account.employee!.id).executeTakeFirstOrThrow()).code).toMatch(/^NV\d{6,}$/u);
  expect((await db.selectFrom('user_permissions').selectAll().where('user_id','=',account.id).execute())).toEqual([]);
  expect(JSON.stringify(await db.selectFrom('audit_logs').select('details').execute())).not.toContain(password);
  provider.resetPassword.mockRejectedValueOnce(new Error('fixture unavailable'));
  await expect(resetStaffPassword(db,actor,provider,account.id,{password})).rejects.toMatchObject({status:503});
  expect(await db.selectFrom('users').select('password_reset_pending').where('id','=',account.id).executeTakeFirst()).toEqual({password_reset_pending:true});
  await resetStaffPassword(db,actor,provider,account.id,{password});
  expect(await db.selectFrom('users').select('password_reset_pending').where('id','=',account.id).executeTakeFirst()).toEqual({password_reset_pending:false});
});

it('rejects stale contact changes across the employee and user screens in both directions',async()=>{
  const account=await createStaff(db,{id:owner,role:'ADMIN'},provider,staffCreateInput.parse({
    username:'versioned-contact',displayName:'Ban đầu',password:randomUUID(),
  }));
  const profile='/api/v1/employees/'+account.employee!.id;
  const user='/api/v1/users/'+account.id;
  const old=(await http('GET',user)).json().employee.version;
  const changes={displayName:'Cập nhật',phone:'0900000001',expectedVersion:old};
  expect((await http('PATCH',profile,changes)).statusCode).toBe(200);
  const contact={displayName:'Ban đầu',phone:null,email:'example@example.test'};
  expect((await http('PATCH',user,contact)).statusCode).toBe(422);
  const stale=await http('PATCH',user,{...contact,expectedVersion:old});
  expect(stale.statusCode).toBe(409);
  expect(stale.json().code).toBe('EMPLOYEE_VERSION_CONFLICT');
  const current=(await http('GET',user)).json();
  expect(current).toMatchObject({displayName:changes.displayName,phone:changes.phone,employee:{version:old+1}});
  const fresh=await http('PATCH',user,{...contact,displayName:'Tên mới',phone:changes.phone,expectedVersion:old+1});
  expect(fresh.statusCode).toBe(200);
  expect(fresh.json().employee.version).toBe(old+2);
  expect((await http('PATCH',profile,{...changes,expectedVersion:old+1})).statusCode).toBe(409);
  expect((await http('GET',profile)).json()).toMatchObject({displayName:'Tên mới',phone:changes.phone,email:contact.email});
});

it('retries only a pending account disable without deactivating the employee or relocking a restored account',async()=>{
  const actor={id:owner,role:'ADMIN' as const};
  const account=await createStaff(db,actor,provider,staffCreateInput.parse({
    username:'retry-disable',displayName:'Đang làm việc',password:randomUUID(),
  }));
  const profile='/api/v1/employees/'+account.employee!.id;
  const path='/api/v1/users/'+account.id+'/status';
  const retry={active:false,retryDisableOnly:true};
  expect((await http('POST',path,{...retry,active:true})).statusCode).toBe(422);
  provider.setEnabled.mockRejectedValueOnce(new Error('fixture offline'));
  await expect(setStaffActive(db,actor,provider,account.id,{active:false})).rejects.toMatchObject({status:503});
  const unchanged={status:'ACTIVE',version:account.employee!.version};
  expect((await http('GET',profile)).json()).toMatchObject({...unchanged,account:{active:false,disablePending:true}});
  await setStaffActive(db,actor,provider,account.id,retry);
  expect((await http('GET',profile)).json()).toMatchObject({...unchanged,account:{active:false,disablePending:false}});
  await setStaffActive(db,actor,provider,account.id,{active:true});
  provider.setEnabled.mockClear();
  await expect(setStaffActive(db,actor,provider,account.id,retry)).rejects.toMatchObject({status:409});
  expect(provider.setEnabled).not.toHaveBeenCalled();
  expect((await http('GET',profile)).json()).toMatchObject({...unchanged,account:{active:true}});
});

it('keeps departure fail-closed, retries once, preserves principal/history and reactivates profile separately',async()=>{
  const actor={id:owner,role:'ADMIN' as const};
  const row=await db.insertInto('employees').values({display_name:'Staff sắp nghỉ',user_id:staff}).returningAll().executeTakeFirstOrThrow();
  const grant={user_id:staff,permission_code:'product.view'};
  await db.insertInto('user_permissions').values(grant).execute();
  const auditBefore=await db.selectFrom('audit_logs').select('id').where('actor_id','=',staff).execute();
  const cmd={status:'INACTIVE' as const,expectedVersion:row.version,requestId:randomUUID()};
  provider.setEnabled.mockClear().mockRejectedValueOnce(new Error('fixture unavailable'));
  await expect(changeEmployeeStatus(db,provider,owner,row.id,cmd)).rejects.toMatchObject({status:503});
  expect((await http('GET','/api/v1/products',undefined,'staff')).statusCode).toBe(401);
  const activate=()=>changeEmployeeStatus(db,provider,owner,row.id,{status:'ACTIVE',expectedVersion:row.version+1,requestId:randomUUID()});
  await expect(activate()).rejects.toMatchObject({status:409});
  await expect(changeEmployeeStatus(db,provider,owner,row.id,cmd)).resolves.toMatchObject({id:row.id,status:'INACTIVE',version:row.version+1});
  await changeEmployeeStatus(db,provider,owner,row.id,cmd);
  expect(provider.setEnabled).toHaveBeenCalledTimes(2);
  const active=await activate();
  expect(active).toMatchObject({id:row.id,status:'ACTIVE',account:{active:false}});
  await expect(changeEmployeeStatus(db,provider,owner,row.id,cmd)).rejects.toMatchObject({status:409});
  expect(await db.selectFrom('user_permissions').selectAll().where('user_id','=',staff).execute()).toEqual([grant]);
  expect(await db.selectFrom('audit_logs').select('id').where('actor_id','=',staff).execute()).toEqual(auditBefore);
  await setStaffActive(db,actor,provider,staff,{active:true});
  expect((await http('GET','/api/v1/products',undefined,'staff')).statusCode).toBe(401);
  expect((await http('POST','/api/v1/employees/'+ownerEmployee+'/status',cmd)).statusCode).toBe(403);
  await expect(db.transaction().execute(rollback)).rejects.toThrow('Cannot remove recorded employee lifecycle commands');
});
