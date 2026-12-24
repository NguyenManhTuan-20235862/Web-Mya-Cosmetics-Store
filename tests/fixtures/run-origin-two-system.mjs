// Dedicated two-system test only. Launch with node --import tsx from the Store root.
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { relayOriginEvents } from '../../apps/server/src/modules/origin-integration/outbox.ts';
import { makeDb, sql } from '../../apps/server/src/platform/db.ts';
import { migrate } from '../../apps/server/src/platform/migrations.ts';
import { postStock } from '../../apps/server/src/modules/inventory/post.ts';
import { createFund } from '../../apps/server/src/modules/cashbook/accounts.ts';

const originRoot=resolve(process.env.ORIGIN_FIXTURE_ROOT??'');
if(!process.env.ORIGIN_FIXTURE_ROOT||!existsSync(resolve(originRoot,'backend/composer.lock'))||existsSync(resolve(originRoot,'backend/.env')))throw Error('Set ORIGIN_FIXTURE_ROOT to the separate Origin test checkout with no backend/.env');
const dbUrl=new URL(process.env.TEST_DATABASE_URL??'');
const fixturePorts={'mya160-fixture-storepg':'55462','mya164-fixture-storepg':'55463','mya-cosmetics-dev-postgres-1':'55432'};
if(dbUrl.hostname!=='127.0.0.1'||dbUrl.port!==fixturePorts[process.env.ORIGIN_FIXTURE_STORE_PG??'mya-cosmetics-dev-postgres-1']||!/^\/mya_[a-z0-9_]+_test$/u.test(dbUrl.pathname))throw Error('TEST_DATABASE_URL must be a named local disposable Store DB on the selected fixture port');
const storeDbName=dbUrl.pathname.slice(1);
// Optional entirely disposable Store PostgreSQL, isolated from the developer stack.
const fixtureStorePg=process.env.ORIGIN_FIXTURE_STORE_PG??'mya-cosmetics-dev-postgres-1';
if(!Object.hasOwn(fixturePorts,fixtureStorePg))throw Error('Unknown Store fixture PostgreSQL');
const linuxHost=process.env.ORIGIN_FIXTURE_LINUX_HOST_NETWORK==='1';
if(linuxHost&&process.platform!=='linux')throw Error('Linux host networking is only supported on Linux fixture hosts');
const lockStore=process.env.ORIGIN_FIXTURE_LOCK_STORE==='1';
if(lockStore&&fixtureStorePg!=='mya164-fixture-storepg')throw Error('Locked proof requires a separate stage164 fixture PostgreSQL');
const scaleOnly=process.env.ORIGIN_FIXTURE_SCALE_ONLY==='1';
const ports=scaleOnly?{store:3198,proxy:3197,origin:8188,web:5288,kc:58124,pg:55542,s3:59123,redis:55642}:{store:3098,proxy:3097,origin:8088,web:5188,kc:58024,pg:55442,s3:59023,redis:55641};
const project='mya158'+randomBytes(5).toString('hex'),realm=project,secret=randomUUID(),kcAdmin=randomUUID(),pgPassword=randomUUID(),redisPassword=randomUUID(),s3Password=randomUUID(),originKey='base64:'+randomBytes(32).toString('base64');
const local=resolve('node_modules','.'+project);mkdirSync(local,{recursive:false});
const composePath=resolve(local,'compose.json'),envPath=resolve(local,'empty.env'),appVolume=project+'_app',archivePath=resolve(local,'origin-backend.tar');
const issuer=`http://127.0.0.1:${ports.kc}/realms/${realm}`,storeUrl=`http://127.0.0.1:${ports.store}`,originUrl=`http://127.0.0.1:${ports.origin}`,originFrontendOrigin=`http://localhost:${ports.web}`;
const storageEndpoint=`http://127.0.0.1:${ports.s3}`,bucket='store-fixture',clientIdent='origin-integration-fixture';
const originDbName='mya_158_'+project.slice(6)+'_test';
const appUsername='mya_fixture_app',appPassword=randomUUID();
const couponOnly=process.env.ORIGIN_FIXTURE_COUPON_ONLY==='1';
const browserMode=process.env.ORIGIN_FIXTURE_BROWSER==='1';
if([scaleOnly,couponOnly,browserMode].filter(Boolean).length>1)throw Error('Scale, coupon-only and browser fixture modes are exclusive');
const phpEnv={ORIGIN_FIXTURE:'1',MYA_STORE_INTEGRATION_SMOKE:'1',APP_NAME:'Fixture',APP_ENV:'local',APP_KEY:originKey,APP_DEBUG:'false',APP_URL:browserMode?`http://localhost:${ports.origin}`:originUrl,FRONTEND_URL:originFrontendOrigin,
  DB_CONNECTION:'pgsql',DB_HOST:linuxHost?'127.0.0.1':'postgres',DB_PORT:linuxHost?String(ports.pg):'5432',DB_DATABASE:originDbName,DB_USERNAME:'fixture',DB_PASSWORD:pgPassword,
  REDIS_HOST:linuxHost?'127.0.0.1':'redis',REDIS_PORT:linuxHost?String(ports.redis):'6379',REDIS_PASSWORD:redisPassword,CACHE_STORE:'redis',SESSION_DRIVER:'redis',QUEUE_CONNECTION:'sync',SESSION_SECURE_COOKIE:'false',SESSION_HTTP_ONLY:'true',SESSION_SAME_SITE:'lax',
  MAIL_MAILER:'array',SHOP_NEW_ORDER_EMAIL:'',LOG_CHANNEL:'stderr',LOG_LEVEL:'error',
  CORS_ALLOWED_ORIGINS:originFrontendOrigin,SANCTUM_STATEFUL_DOMAINS:`localhost:${ports.web},localhost:${ports.origin},127.0.0.1:${ports.origin}`,
  FILESYSTEM_DISK:'s3',FILAMENT_FILESYSTEM_DISK:'s3',AWS_ACCESS_KEY_ID:'fixtureadmin',AWS_SECRET_ACCESS_KEY:s3Password,AWS_DEFAULT_REGION:'us-east-1',AWS_BUCKET:'fixture-origin',AWS_EXPORT_BUCKET:'fixture-origin-exports',AWS_REVIEW_BUCKET:'fixture-origin-reviews',AWS_ENDPOINT:linuxHost?storageEndpoint:'http://minio:9000',AWS_URL:`http://127.0.0.1:${ports.s3}/fixture-origin`,AWS_USE_PATH_STYLE_ENDPOINT:'true',
  STORE_INTEGRATION_ENABLED:'true',STORE_INTEGRATION_BASE_URL:`http://${linuxHost?'127.0.0.1':'host.docker.internal'}:${ports.proxy}`,STORE_INTEGRATION_TOKEN_URL:`http://${linuxHost?'127.0.0.1':'host.docker.internal'}:${ports.kc}/realms/${realm}/protocol/openid-connect/token`,STORE_INTEGRATION_CLIENT_ID:clientIdent,STORE_INTEGRATION_CLIENT_SECRET:secret,STORE_INTEGRATION_ALLOW_LOCAL_HTTP:'true',
  STORE_INTEGRATION_SHIPPING_FEE_EXPRESS_VND:'0',STORE_INTEGRATION_SHIPPING_FEE_INNER_CITY_VND:browserMode?'20000':'0',STORE_INTEGRATION_SHIPPING_FEE_PROVINCE_VND:'0',PHP_CLI_SERVER_WORKERS:'4'};
const compose={services:{
  postgres:{image:'postgres:16.10-alpine',environment:{POSTGRES_DB:originDbName,POSTGRES_USER:'fixture',POSTGRES_PASSWORD:pgPassword},ports:[`127.0.0.1:${ports.pg}:5432`],volumes:['pgdata:/var/lib/postgresql/data'],healthcheck:{test:['CMD-SHELL','pg_isready -U fixture -d '+originDbName],interval:'2s',timeout:'3s',retries:60}},
  redis:{image:'redis:7.4.6-alpine',command:['redis-server','--requirepass',redisPassword],volumes:['redisdata:/data'],...(linuxHost?{ports:[`127.0.0.1:${ports.redis}:6379`]}:{})},
  minio:{image:'mya-minio:2025.04.22',command:['server','/data'],environment:{MINIO_ROOT_USER:'fixtureadmin',MINIO_ROOT_PASSWORD:s3Password},ports:[`127.0.0.1:${ports.s3}:9000`],volumes:['miniodata:/data']},
  keycloak:{image:'quay.io/keycloak/keycloak:26.8.2',command:['start-dev'],environment:{KC_BOOTSTRAP_ADMIN_USERNAME:'fixture-admin',KC_BOOTSTRAP_ADMIN_PASSWORD:kcAdmin,KC_HOSTNAME:`http://127.0.0.1:${ports.kc}`},ports:[`127.0.0.1:${ports.kc}:8080`]},
  php:{image:'mya-php:dev',environment:phpEnv,working_dir:'/var/www/html',...(linuxHost?{network_mode:'host'}:{ports:[`127.0.0.1:${ports.origin}:8080`]}),
    volumes:['app:/var/www/html'],
    command:['sh','-c','cd public && exec php -S '+(linuxHost?'127.0.0.1:'+ports.origin:'0.0.0.0:8080')+' ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php']}
},volumes:{pgdata:{},redisdata:{},miniodata:{},app:{name:appVolume}}};
writeFileSync(composePath,JSON.stringify(compose),{mode:0o600});writeFileSync(envPath,'',{mode:0o600});
const composeArgs=['compose','--project-name',project,'--project-directory',local,'--env-file',envPath,'-f',composePath];
function docker(args,{capture=false,allowFailure=false}={}){
  const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024});
  if(r.status!==0&&!allowFailure){
    let diagnostic=(r.stderr??'').slice(-3000);
    for(const value of [secret,kcAdmin,pgPassword,redisPassword,s3Password,originKey,appPassword])diagnostic=diagnostic.replaceAll(value,'[redacted]');
    throw Error('Fixture Docker step failed: '+args.slice(0,2).join(' ')+' (exit '+r.status+') '+diagnostic);
  }
  if(capture)return r.stdout.trim();
  return r.status;
}
const dc=(args,opts)=>docker([...composeArgs,...args],opts);
// PHP may call the in-process fault proxy; use async spawn so the HTTP loop keeps serving.
const execOrigin=(args)=>new Promise((resolve,reject)=>{
  const child=spawn('docker',[...composeArgs,'exec','-T','php',...args],{windowsHide:true,stdio:['ignore','pipe','pipe']});
  const out=[],err=[];child.stdout.on('data',x=>out.push(x));child.stderr.on('data',x=>err.push(x));child.on('error',reject);
  child.on('exit',code=>{
    if(code===0)resolve(Buffer.concat(out).toString().trim());
    else { let diagnostic=Buffer.concat(err).toString().slice(-3000);for(const value of [secret,kcAdmin,pgPassword,redisPassword,s3Password,originKey,appPassword])diagnostic=diagnostic.replaceAll(value,'[redacted]');reject(Error('Fixture PHP step failed (exit '+code+') '+diagnostic)); }
  });
});
const fixtureVendorSource=process.env.ORIGIN_VENDOR_CACHE??'mya_phpvendor';
const focusedTool=async(tool,marker)=>{
  const result=await execOrigin(['php','tools/'+tool]);
  if(!result.includes(marker)){
    let diagnostic=result.slice(-1200);for(const value of [secret,kcAdmin,pgPassword,redisPassword,s3Password,originKey,appPassword])diagnostic=diagnostic.replaceAll(value,'[redacted]');
    throw Error('Fixture smoke did not report explicit success: '+tool+' '+diagnostic);
  }
  console.log(result);return result;
};
const verifyApplicationGuards=()=>focusedTool('store-owned-guards-smoke.php','"ok":true');
let verifyGuards=verifyApplicationGuards;
async function verifyDatabaseGuards(pool){
  const statements=['update inventory_batches set quantity=quantity where false','update inventory_movements set change_qty=change_qty where false','update orders set status=status where false','delete from order_items where false','delete from order_status_history where false','update products set name=name where false','update product_variants set price=price where false','update categories set name=name where false','update brands set name=name where false'];
  const who=await pool.query('select current_user');
  if(who.rows[0].current_user!==appUsername)throw Error('Raw SQL guard must run as application role');
  for(const statement of statements){
    let denied=false;
    try{await pool.query(statement);}catch(error){if(error.code!=='42501')throw error;denied=true;}
    if(!denied)throw Error('Origin database accepted prohibited legacy write');
  }
  await pool.query('update products set description=description where false');
  console.log('Origin runtime application role: nine raw writes denied, web content update privilege available');
}
const verifyVendorCode=`$lock=json_decode(file_get_contents('/fixture-lock.json'),true);$meta=json_decode(file_get_contents('/vendor-code/composer/installed.json'),true);if(!$meta)exit(3);$installed=array_column($meta['packages'],null,'name');foreach($lock['packages'] as $p){$q=$installed[$p['name']]??[];if(($q['version']??null)!==$p['version']||($q['source']['reference']??null)!==($p['source']['reference']??null)||($q['dist']['reference']??null)!==($p['dist']['reference']??null)||($q['dist']['shasum']??null)!==($p['dist']['shasum']??null))exit(2);}echo 'Exact locked runtime dependencies verified';`;
const verifyMounts=['--mount','type=bind,source='+resolve(originRoot,'backend/composer.lock')+',target=/fixture-lock.json,readonly','--mount','type=volume,source='+fixtureVendorSource+',target=/vendor-code,readonly'];
const children=[];let db,originPool,appPool,storageClient,proxy,dbCreated=false,composeStarted=false,appCreated=false,mode='off',dropped=0;
const createAppChild=(file,env)=>{
  const child=spawn(process.execPath,['--import','tsx',file],{cwd:resolve('apps/server'),env,stdio:['ignore','ignore','ignore'],windowsHide:true});
  children.push(child);return child;
};
const until=async(fn,ms=120000)=>{const end=Date.now()+ms;while(Date.now()<end){try{const value=await fn();if(value)return value;}catch{}await sleep(500);}throw Error('Fixture readiness timeout');};
const token=async(iss,params)=>{const response=await fetch(iss+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(4000)});if(!response.ok)return null;return (await response.json()).access_token;};
const serverEnv={NODE_ENV:'test',ENABLED_MODULES:'goods,stocktake,sales,reports,origin',APP_ORIGIN:'http://localhost:5173',API_HOST:'127.0.0.1',PORT:String(ports.store),DATABASE_URL:dbUrl.href,OIDC_ISSUER:issuer,OIDC_CLIENT_ID:'fixture-web',OIDC_CLIENT_SECRET:randomUUID(),ORIGIN_INTEGRATION_ENABLED:'1',S3_ENDPOINT:storageEndpoint,S3_REGION:'us-east-1',S3_BUCKET:bucket,S3_ACCESS_KEY:'fixtureadmin',S3_SECRET_KEY:s3Password,PINO_LEVEL:'silent',WORKER_CONCURRENCY:'1',PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,TMP:process.env.TMP,USERPROFILE:process.env.USERPROFILE};
function readOnly(pool,query,params=[]){if(!/^\s*select\b/iu.test(query)||query.includes(';'))throw Error('Fixture read-only SELECT required');return pool.connect().then(async c=>{try{await c.query('begin read only');const r=await c.query(query,params);await c.query('rollback');return r.rows;}finally{await c.query('rollback').catch(()=>{});c.release();}});}
try {
  console.log('Disposable project: '+project+(couponOnly?'; coupon-only Origin DB: '+originDbName:'; Store DB: '+storeDbName));
  if(!/^mya158[a-f0-9]{10}$/u.test(project)||!/^mya_[a-z0-9_]+_test$/u.test(storeDbName))throw Error('Invalid fixture namespace');
  // A separate database; createdb refuses an existing name; cleanup only follows successful creation.
  if(!couponOnly){
    const expectedLabel=fixtureStorePg==='mya164-fixture-storepg'?'stage164':fixtureStorePg==='mya160-fixture-storepg'?'stage160':null;
    if(expectedLabel&&docker(['inspect','--format','{{index .Config.Labels "mya.fixture"}}',fixtureStorePg],{capture:true}).trim()!==expectedLabel)throw Error('Store fixture container label mismatch');
    docker(['exec',fixtureStorePg,'createdb','-U','mya_dev',storeDbName]);dbCreated=true;
  }
  if(!/^[a-zA-Z0-9_-]+$/u.test(fixtureVendorSource)||!docker(['volume','inspect','--format','{{.Name}}',fixtureVendorSource],{capture:true}))throw Error('Vendor-only cache is missing');
  console.log(docker(['run','--rm','--pull','never',...verifyMounts,'--entrypoint','php','mya-php:dev','-r',verifyVendorCode],{capture:true}));
  const archive=spawnSync('git',['-C',originRoot,'archive','--format=tar','--output='+archivePath,'HEAD','backend'],{windowsHide:true,stdio:'ignore'});
  if(archive.status!==0)throw Error('Cannot archive committed Origin fixture source');
  docker(['volume','create',appVolume]);appCreated=true;
  docker(['run','--rm','--pull','never','--user','root','--mount','type=volume,source='+fixtureVendorSource+',target=/vendor-code,readonly','--mount','type=volume,source='+appVolume+',target=/fixture-app','--mount','type=bind,source='+archivePath+',target=/fixture-backend.tar,readonly','--entrypoint','sh','mya-php:dev','-c','tar -xf /fixture-backend.tar --strip-components=1 -C /fixture-app && mkdir /fixture-app/vendor && cp -a /vendor-code/. /fixture-app/vendor/']);
  composeStarted=true;dc(['up','-d','--pull','never','postgres','redis',...(couponOnly?[]:['minio','keycloak'])]);
  await until(()=>{const r=dc(['exec','-T','postgres','pg_isready','-U','fixture','-d',originDbName],{allowFailure:true});return r===0;});
  if(couponOnly){
    dc(['run','--rm','--no-deps','--user','root','--entrypoint','sh','php','-c','mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs storage/app/private bootstrap/cache; chown -R www-data:www-data storage bootstrap/cache']);
    dc(['up','-d','--pull','never','php']);
    await execOrigin(['php','artisan','migrate','--force','--no-interaction']);
    await focusedTool('store-checkout-coupon-fixture.php','PASS durable checkout lost response');
  }else{
  const adminToken=await until(()=>token(`http://127.0.0.1:${ports.kc}/realms/master`,{grant_type:'password',client_id:'admin-cli',username:'fixture-admin',password:kcAdmin}),180000);
  const scopes=['catalog.read','orders.read','orders.write','events.read','reconcile.read'];
  const createRealm=await fetch(`http://127.0.0.1:${ports.kc}/admin/realms`,{method:'POST',headers:{authorization:'Bearer '+adminToken,'content-type':'application/json'},body:JSON.stringify({realm,enabled:true,sslRequired:'NONE',accessTokenLifespan:300,
    clientScopes:scopes.map(name=>({name,protocol:'openid-connect',attributes:{'include.in.token.scope':'true'}})),clients:[{clientId:clientIdent,enabled:true,secret,publicClient:false,serviceAccountsEnabled:true,standardFlowEnabled:false,directAccessGrantsEnabled:false,defaultClientScopes:scopes,protocolMappers:[{name:'integration audience',protocol:'openid-connect',protocolMapper:'oidc-audience-mapper',config:{'included.custom.audience':'mya-store-integration','access.token.claim':'true','id.token.claim':'false'}}]}]})});
  if(!createRealm.ok)throw Error('Fixture Keycloak realm creation failed');
  const machineToken=await until(()=>token(issuer,{grant_type:'client_credentials',client_id:clientIdent,client_secret:secret}));
  const claims=JSON.parse(Buffer.from(machineToken.split('.')[1],'base64url').toString());
  if(claims.iss!==issuer||typeof claims.sub!=='string')throw Error('Fixture issuer mismatch');
  db=makeDb(dbUrl.href);await migrate(db);
  const {id:actorId}=await db.insertInto('users').values({issuer:'urn:mya:origin-service',subject:randomUUID(),display_name:'Fixture web actor',role:'STAFF',active:false}).returning('id').executeTakeFirstOrThrow();
  const {id:adminId}=await db.insertInto('users').values({issuer:'fixture',subject:randomUUID(),display_name:'Fixture admin',role:'ADMIN'}).returning('id').executeTakeFirstOrThrow();
  const adminSession=randomUUID();await db.insertInto('sessions').values({token_hash:createHash('sha256').update(adminSession).digest('hex'),user_id:adminId,expires_at:new Date(Date.now()+3600000)}).execute();
  const {id:clientId}=await db.insertInto('origin_integration_clients').values({issuer,client_id:clientIdent,subject:claims.sub,actor_id:actorId,enabled:true}).returning('id').executeTakeFirstOrThrow();
  const {id:warehouseId}=await db.insertInto('warehouses').values({code:'FIXTURE158',name:'Fixture warehouse'}).returning('id').executeTakeFirstOrThrow();
  const {id:unitId}=await db.insertInto('units').values({name:'Fixture unit',normalized_name:'fixture unit'}).returning('id').executeTakeFirstOrThrow();
  await db.updateTable('origin_integration_settings').set({warehouse_id:warehouseId,enabled:true}).execute();
  const {id:cashAccountId}=await createFund(db,adminId,{requestId:randomUUID(),kind:'CASH',name:'Fixture cash',warehouseId,note:''});
  const products={};
  for(const name of ['rename','race','retry','cancel','return','outage']){
    const sku='FIXTURE158-'+name.toUpperCase(),priceVnd='100000',variantId=randomUUID();
    const {id:storeId}=await db.insertInto('products').values({sku,name:'Fixture '+name,base_unit_id:unitId,sale_price_vnd:priceVnd,product_group_id:null}).returning('id').executeTakeFirstOrThrow();
    await db.transaction().execute(trx=>postStock(trx,{kind:'OPENING',warehouseId,documentId:randomUUID()},[{lineId:randomUUID(),productId:storeId,quantityBase:name==='race'?1:4,unitCost:'50000'}]));
    await db.insertInto('origin_product_mappings').values({origin_variant_id:variantId,store_product_id:storeId}).execute();
    products[name]={storeId,variantId,sku,priceVnd};
  }
  const require=createRequire(resolve('apps/server/package.json'));
  const {Pool}=require('pg'),{S3Client,CreateBucketCommand}=require('@aws-sdk/client-s3');
  originPool=new Pool({host:'127.0.0.1',port:ports.pg,user:'fixture',password:pgPassword,database:originDbName});
  storageClient=new S3Client({endpoint:storageEndpoint,region:'us-east-1',forcePathStyle:true,credentials:{accessKeyId:'fixtureadmin',secretAccessKey:s3Password}});
  await until(async()=>{await storageClient.send(new CreateBucketCommand({Bucket:bucket}));return true;});
  for(const b of ['fixture-origin','fixture-origin-exports','fixture-origin-reviews'])await storageClient.send(new CreateBucketCommand({Bucket:b}));
  // Writable runtime storage/cache are fixture-owned volumes; never source checkout or user data.
  dc(['run','--rm','--no-deps','--user','root','--entrypoint','sh','php','-c','mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs storage/app/private bootstrap/cache; chown -R www-data:www-data storage bootstrap/cache']);
  dc(['up','-d','--pull','never','php']);
  await until(()=>fetch(originUrl+'/up',{signal:AbortSignal.timeout(2000)}).then(r=>r.ok));
  await execOrigin(['php','artisan','migrate','--force','--no-interaction']);
  if(process.env.ORIGIN_FIXTURE_FOCUSED==='1'){await focusedTool('store-catalog-projection-smoke.php','Origin Store catalog focused smoke passed');await focusedTool('store-projection-contract-smoke.php','Store projection pure contract checks passed');await verifyGuards();}
  for(const [name,product] of Object.entries(products)){
    const result=await originPool.query('insert into products(name,slug) values($1,$2) returning id',['Fixture '+name,'fixture-'+name]);
    await originPool.query('insert into product_variants(id,product_id,sku,name,price) values($1,$2,$3,$4,$5)',[product.variantId,result.rows[0].id,product.sku,'Fixture '+name,product.priceVnd]);
    if((await originPool.query("select to_regclass('public.store_variant_mappings') as name")).rows[0].name)await originPool.query('insert into store_variant_mappings(origin_variant_id,store_product_id) values($1,$2)',[product.variantId,product.storeId]);
  }
  if(scaleOnly){
    // Model pre-existing catalog loaded before integration is enabled; no artificial event backlog for initial import.
    await db.updateTable('origin_integration_settings').set({warehouse_id:null,enabled:false}).execute();
    // Version/variant digits are fixed so ids are RFC 4122 like gen_random_uuid(); the event contract rejects others.
    // Fixture-only synthetic catalog rows; source ledger is exercised separately on the six normal products.
    await db.transaction().execute(async trx=>{
      await sql`insert into products(id,sku,name,base_unit_id,sale_price_vnd) select overlay(overlay(md5('scale160-store-'||i) placing '4' from 13) placing '8' from 17)::uuid,'SCALE160-'||lpad(i::text,5,'0'),'Synthetic scale '||i,${unitId}::uuid,100000+i from generate_series(1,9994)i`.execute(trx);
      await sql`insert into stock_balances(warehouse_id,product_id,on_hand,avg_cost) select ${warehouseId}::uuid,id,10,50000 from products where sku like 'SCALE160-%'`.execute(trx);
      await sql`insert into origin_product_mappings(origin_variant_id,store_product_id) select overlay(overlay(md5('scale160-variant-'||i) placing '4' from 13) placing '8' from 17)::uuid::text,overlay(overlay(md5('scale160-store-'||i) placing '4' from 13) placing '8' from 17)::uuid from generate_series(1,9994)i`.execute(trx);
    });
    await originPool.query(`insert into products(id,name,slug) select overlay(overlay(md5('scale160-origin-'||i) placing '4' from 13) placing '8' from 17)::uuid,'Synthetic scale '||i,'scale160-'||i from generate_series(1,9994)i`);
    await originPool.query(`insert into product_variants(id,product_id,sku,name,price) select overlay(overlay(md5('scale160-variant-'||i) placing '4' from 13) placing '8' from 17)::uuid,overlay(overlay(md5('scale160-origin-'||i) placing '4' from 13) placing '8' from 17)::uuid,'SCALE160-'||lpad(i::text,5,'0'),'Synthetic scale '||i,1 from generate_series(1,9994)i`);
    await originPool.query(`insert into store_variant_mappings(origin_variant_id,store_product_id) select overlay(overlay(md5('scale160-variant-'||i) placing '4' from 13) placing '8' from 17)::uuid,overlay(overlay(md5('scale160-store-'||i) placing '4' from 13) placing '8' from 17)::uuid from generate_series(1,9994)i`);
    await db.updateTable('origin_integration_settings').set({warehouse_id:warehouseId,enabled:true}).execute();
    while(await relayOriginEvents(db,500)>0){ /* real relay to stable starting watermark; seed time excluded */ }
  }
  if(lockStore){
    // Seed and application-level guard smoke run with the owner, before privilege locking.
    // Actual checkout, sync, reconciliation and browser run with the restricted role.
    await verifyApplicationGuards();
    phpEnv.DB_APP_USERNAME=appUsername;phpEnv.DB_APP_PASSWORD=appPassword;
    writeFileSync(composePath,JSON.stringify(compose),{mode:0o600});
    dc(['up','-d','--no-deps','--force-recreate','--pull','never','php']);
    await until(()=>fetch(originUrl+'/up',{signal:AbortSignal.timeout(2000)}).then(r=>r.ok));
    await execOrigin(['php','tools/provision-db-role.php','--lock-store']);
    await execOrigin(['php','tools/provision-db-role.php']);
    delete phpEnv.DB_APP_USERNAME;delete phpEnv.DB_APP_PASSWORD;
    phpEnv.DB_USERNAME=appUsername;phpEnv.DB_PASSWORD=appPassword;
    writeFileSync(composePath,JSON.stringify(compose),{mode:0o600});
    dc(['up','-d','--no-deps','--force-recreate','--pull','never','php']);
    await until(()=>fetch(originUrl+'/up',{signal:AbortSignal.timeout(2000)}).then(r=>r.ok));
    const runtimeRole=await execOrigin(['php','-r',`$p=new PDO('pgsql:host='.getenv('DB_HOST').';port='.getenv('DB_PORT').';dbname='.getenv('DB_DATABASE'),getenv('DB_USERNAME'),getenv('DB_PASSWORD'));echo $p->query('select current_user')->fetchColumn();`]);
    if(runtimeRole!==appUsername)throw Error('Origin PHP runtime is not using the locked application role');
    appPool=new Pool({host:'127.0.0.1',port:ports.pg,user:appUsername,password:appPassword,database:originDbName});
    verifyGuards=()=>verifyDatabaseGuards(appPool);
    await verifyGuards();
  }
  const api=createAppChild('src/bootstrap/api.ts',serverEnv);createAppChild('src/bootstrap/worker.ts',serverEnv);
  await until(async()=>{if(api.exitCode!==null)throw Error('Store API stopped');return (await fetch(storeUrl+'/health/ready',{signal:AbortSignal.timeout(2000)})).ok;});
  const trace=(req,started,result)=>{if(process.env.ORIGIN_FIXTURE_TRACE==='1')console.log('Store request '+req.method+' '+req.url.split('?')[0]+' '+result+' '+Math.round(performance.now()-started)+' ms');};
  proxy=createServer(async(req,res)=>{
    const started=performance.now();
    if(mode==='outage'){res.destroy();return;}
    try{
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=Buffer.concat(chunks);
      const headers={...req.headers};delete headers.host;delete headers.connection;delete headers['content-length'];
      const upstream=await fetch(storeUrl+req.url,{method:req.method,headers,...(body.length?{body}:{}),signal:AbortSignal.timeout(30000)});
      const bytes=Buffer.from(await upstream.arrayBuffer());
      if(mode==='drop'&&req.method==='POST'&&req.url==='/api/v1/integration/origin/orders'&&[200,201].includes(upstream.status)){mode='off';dropped++;res.destroy();return;}
      trace(req,started,upstream.status);res.statusCode=upstream.status;for(const [key,value] of upstream.headers){if(!['connection','content-encoding','content-length','transfer-encoding'].includes(key))res.setHeader(key,value);}res.end(bytes);
    }catch(error){trace(req,started,error.name);res.destroy();}
  });
  await new Promise(r=>proxy.listen(ports.proxy,'127.0.0.1',r));
  // Genuine token + actual Store catalog request from PHP container, no token/secret in output.
  if(!scaleOnly){
  const proof=await execOrigin(['php','-r',`$p=['grant_type'=>'client_credentials','client_id'=>getenv('STORE_INTEGRATION_CLIENT_ID'),'client_secret'=>getenv('STORE_INTEGRATION_CLIENT_SECRET')];$c=stream_context_create(['http'=>['method'=>'POST','header'=>'Content-Type: application/x-www-form-urlencoded','content'=>http_build_query($p),'timeout'=>5]]);$t=json_decode(file_get_contents(getenv('STORE_INTEGRATION_TOKEN_URL'),false,$c),true);if(!isset($t['access_token']))exit(2);$r=stream_context_create(['http'=>['header'=>'Authorization: Bearer '.$t['access_token'],'timeout'=>20,'ignore_errors'=>true]]);$raw=file_get_contents(getenv('STORE_INTEGRATION_BASE_URL').'/api/v1/integration/origin/catalog',false,$r);$data=json_decode($raw?:'{}',true);$status=preg_match('~^HTTP/[^ ]+ ([0-9]{3})~',$http_response_header[0]??'',$match)?$match[1]:'unavailable';if(count($data['items']??[])!==6){$c=$data['code']??'';fwrite(STDERR,'Machine catalog HTTP '.$status.' items '.count($data['items']??[]).' problem '.(is_string($c)&&preg_match('/^[A-Z0-9_]{1,80}$/D',$c)?$c:'unknown'));exit(3);}echo 'PHP machine catalog: six synthetic products';`]);
  console.log(proof);
  if((await originPool.query("select to_regclass('public.store_catalog_projections') as name")).rows[0].name){await execOrigin(['php','artisan','store:poll','--no-interaction']);const {rows:[row]}=await originPool.query('select count(*)::int n from store_catalog_projections where active');if(row.n!==6)throw Error('Actual Origin poll did not capture six projections');console.log('Actual Origin StoreClient poll: six durable projections');}
  }
  const storePool=new Pool({connectionString:dbUrl.href});
  const fixture={disposable:true,storeUrl,originUrl,originFrontendOrigin,storeAppOrigin:serverEnv.APP_ORIGIN,adminCookie:'mya_session='+adminSession,warehouseId,unitId,cashAccountId,products,clientId,
    execOrigin,scaleOnly,applyScaleDelta:async()=>{if(!scaleOnly)throw Error('Scale-only fixture');await db.transaction().execute(async trx=>{await sql`update products set sale_price_vnd=sale_price_vnd+1000 where sku in ('SCALE160-00001','SCALE160-00002')`.execute(trx);await sql`update products set sku='SCALE160-RENAMED' where sku='SCALE160-00003'`.execute(trx);});while(await relayOriginEvents(db,500)>0){ /* real relay */ }},queryStore:(q,p)=>readOnly(storePool,q,p),queryOrigin:(q,p)=>readOnly(originPool,q,p),
    fault:(value)=>{if(!['off','drop','outage'].includes(value))throw Error('Invalid fault mode');mode=value;return {dropped};},
    getDroppedResponses:()=>dropped,
    sync:async()=>{await until(async()=>{const {rows:[row]}=await storePool.query('select count(*)::int as n from origin_outbox where sequence is null');return row.n===0;},30000);return execOrigin(['php','artisan','store:poll','--no-interaction']);},
    reconcile:async()=>{const previous=(await originPool.query('select id from store_reconciliation_runs')).rows.map(r=>r.id);await execOrigin(['php','artisan','store:reconcile','--on-demand','--no-interaction']);const {rows:[row]}=await originPool.query('select drift_count,snapshot_watermark::text as mark from store_reconciliation_runs where id<>all($1::uuid[])',[previous]);const {rows:[state]}=await originPool.query('select watermark::text as mark from store_integration_state where id=1');if(!row||row.mark!==state.mark)throw Error('Reconciliation was not newly verified at the local watermark');return {status:Number(row.drift_count)===0?'MATCHED':'DRIFT',mismatches:Number(row.drift_count)};},
    injectOriginProjectionDrift:async(id)=>{if(!Object.values(products).some(p=>p.storeId===id))throw Error('Fixture product only');const {rows:[row]}=await originPool.query("update store_catalog_projections set sale_price_vnd=sale_price_vnd+1,projection=jsonb_set(projection,'{salePriceVnd}',to_jsonb((sale_price_vnd+1)::text)) where store_product_id=$1 returning sale_price_vnd::text as price",[id]);return {corruptedPrice:row.price};},
    verifyGuards};
  try {
    if(browserMode){
      const front=resolve(originRoot,'frontend'),next=resolve(front,'node_modules/next/dist/bin/next');if(!existsSync(next))throw Error('Install locked Origin frontend dependencies first');
      const web=spawn(process.execPath,[next,'dev','--hostname','127.0.0.1','--port',String(ports.web)],{cwd:front,env:{...process.env,API_URL:`http://localhost:${ports.origin}/api/v1`,NEXT_PUBLIC_API_URL:`http://localhost:${ports.origin}/api/v1`,STOREFRONT_MODE:'live',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','ignore','ignore'],windowsHide:true});children.push(web);
      await until(async()=>web.exitCode===null&&(await fetch(originFrontendOrigin+'/products/fixture-race',{signal:AbortSignal.timeout(20000)})).ok,120000);
      // Precompile route shells only: no order ID, no checkout/confirmation or data mutation.
      for(const path of ['/gio-hang','/dat-hang','/dat-hang-thanh-cong'])await until(async()=>web.exitCode===null&&(await fetch(originFrontendOrigin+path,{signal:AbortSignal.timeout(30000)})).ok,120000);
      const scenario=await import(pathToFileURL(resolve(front,'tools/e2e/store-origin-browser-scenario.mjs')).href);
      let polling=true;const poll=async()=>{while(polling){await sleep(15000);if(!polling)break;await fixture.sync().catch(()=>{});}};const pollingTask=poll();
      try{await scenario.runStoreOriginBrowser(fixture);}finally{polling=false;await pollingTask;}
    }
    const scenarioPath=scaleOnly?'tests/fixtures/run-origin-scale-scenario.mjs':process.env.ORIGIN_FIXTURE_SCENARIO;
    if(scenarioPath){const scenario=await import(pathToFileURL(resolve(scenarioPath)).href);await scenario.runOriginSystemScenario(fixture);}
    if(process.env.ORIGIN_FIXTURE_FOCUSED==='1')await focusedTool('store-checkout-coupon-fixture.php','PASS durable checkout lost response');
  }finally{await storePool.end();}
  }
} finally {
  if(proxy)await new Promise(r=>proxy.close(r));
  for(const child of children){if(child.exitCode===null)child.kill();}
  await Promise.all(children.map(child=>child.exitCode===null?new Promise(r=>child.once('exit',r)):Promise.resolve()));
  await db?.destroy();await appPool?.end();await originPool?.end();storageClient?.destroy();
  if(composeStarted)dc(['down','-v','--remove-orphans'],{allowFailure:true});
  if(appCreated)docker(['volume','rm',appVolume],{allowFailure:true});
  if(dbCreated)docker(['exec',fixtureStorePg,'dropdb','-U','mya_dev',storeDbName],{allowFailure:true});
  for(const file of [composePath,envPath,archivePath])if(existsSync(file))unlinkSync(file);
  rmdirSync(local);
}
