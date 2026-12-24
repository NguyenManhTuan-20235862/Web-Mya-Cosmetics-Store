// 158.6 two-system acceptance. Only the disposable 158.1 runner may call this.
// No production credentials, network destinations or DB mutations are supplied here.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const local=(url,port)=>{const parsed=new URL(url);assert(['127.0.0.1','localhost'].includes(parsed.hostname)&&Number(parsed.port)===port,'Disposable loopback fixture required');return parsed.origin;};
const rows=value=>Array.isArray(value)?value:value.rows;
const code=response=>response.body?.code??response.body?.error?.code??'';
function expectStatus(response,expected,label){
 assert(expected.includes(response.status),label+' HTTP '+response.status+' '+code(response));
 return response.body?.data??response.body;
}
async function json(response){
 const text=await response.text();
 let body;try{body=JSON.parse(text);}catch{body=null;}
 return {status:response.status,body,headers:response.headers,bodyKind:body===null?(text.trim().startsWith('<')?'html':'non-json'):(Array.isArray(body)?'array':typeof body),bodyLength:text.length};
}

// A real guest session: CSRF cookie + Origin and Referer, no test-auth bypass.
function guestClient(originUrl,frontend){
 const cookies=new Map();
 async function request(method,path,body,attempt=0){
  const headers={accept:'application/json',origin:frontend,referer:frontend+'/'};
  if(cookies.size)headers.cookie=Array.from(cookies,([key,value])=>key+'='+value).join('; ');
  if(cookies.has('MYA-XSRF-TOKEN'))headers['X-XSRF-TOKEN']=decodeURIComponent(cookies.get('MYA-XSRF-TOKEN'));
  if(body!==undefined)headers['content-type']='application/json';
  const response=await fetch(originUrl+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(90000),redirect:'manual'});
  for(const cookie of response.headers.getSetCookie()){
   const pair=cookie.split(';',1)[0],i=pair.indexOf('=');if(i>0)cookies.set(pair.slice(0,i),pair.slice(i+1));
  }
  const result=await json(response);
  // Honor actual throttling. A retry never changes the idempotency key.
  if(result.status===429&&attempt<3){
   const retry=Number(result.headers.get('retry-after')??'6');
   await sleep(Math.max(1000,Math.min(65000,retry*1000+200)));
   return request(method,path,body,attempt+1);
  }
  return result;
 }
 return {request,async init(){expectStatus(await request('GET','/sanctum/csrf-cookie'),[200,204],'CSRF');assert(cookies.has('MYA-XSRF-TOKEN'),'Storefront MYA-XSRF-TOKEN absent');}};
}
export async function runOriginSystemScenario(fixture){
 assert.equal(fixture.disposable,true);assert.equal(fixture.scaleOnly,true);
 const store=local(fixture.storeUrl,3198),origin=local(fixture.originUrl,8188),frontend=local(fixture.originFrontendOrigin,5288);
 const qO=async(q,p=[])=>rows(await fixture.queryOrigin(q,p)),qS=async(q,p=[])=>rows(await fixture.queryStore(q,p));
 const now=()=>performance.now();
 assert.equal(Number((await qO('select count(*)::int n from store_catalog_projections'))[0].n),0,'Initial sync must start empty');
 // store:poll keeps its reason in the durable state, not in the exit output.
 const poll=()=>fixture.execOrigin(['php','artisan','store:poll','--no-interaction']).catch(async error=>{const [failed]=await qO('select last_error from store_integration_state where id=1');throw Error('store:poll failed: '+failed?.last_error,{cause:error});});
 const first=now();await poll();const initialMs=now()-first;
 const [state]=await qO('select watermark::text,last_error,last_success_at from store_integration_state where id=1');
 assert(state.last_success_at&&!state.last_error,'Actual Origin initial sync did not complete');
 assert.equal(Number((await qO('select count(*)::int n from store_catalog_projections where active'))[0].n),10000);
 assert.equal(Number((await qO('select count(*)::int n from store_variant_mappings m join store_catalog_projections p on p.store_product_id=m.store_product_id where p.active'))[0].n),10000);
 const snapshotBefore=await qO('select store_product_id::text id,sku,version::text,sale_price_vnd::text price,refreshed_at from store_catalog_projections order by store_product_id');
 const deltaTotalStart=now();await fixture.applyScaleDelta();const start=now();await poll();const deltaMs=now()-start,deltaTotalMs=now()-deltaTotalStart;
 const snapshotAfter=await qO('select store_product_id::text id,sku,version::text,sale_price_vnd::text price,refreshed_at from store_catalog_projections order by store_product_id');
 assert.equal(snapshotAfter.length,10000);const changes=snapshotAfter.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(snapshotBefore[i]));assert.equal(changes.length,3,'Small delta rewrote unchanged catalog rows');
 assert(changes.some(x=>x.sku==='SCALE160-RENAMED'));assert(changes.some(x=>x.sku==='SCALE160-00001'&&x.price==='101001'));assert(changes.some(x=>x.sku==='SCALE160-00002'&&x.price==='101002'));
 const [afterState]=await qO('select watermark::text,last_error,last_success_at from store_integration_state where id=1');assert(afterState.last_success_at&&!afterState.last_error&&BigInt(afterState.watermark)>BigInt(state.watermark));
 const stats=[];
 for(const path of ['/api/v1/products?per_page=24','/api/v1/products?q=SCALE160-00001&per_page=24','/api/v1/products?min=100500&max=104000&sort=price-asc&per_page=24']){
  const samples=[];let firstMs=0;for(let n=0;n<22;n++){const t=now(),r=await fetch(origin+path,{headers:{accept:'application/json'},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200);const data=await r.json();assert(Array.isArray(data.data));assert(data.data.length>0,'Benchmark query must return actual products');if(path.includes('q=SCALE160-00001'))assert(data.data.some(p=>p.variants.some(v=>v.sku==='SCALE160-00001'&&v.price===101001)),'Public search did not reflect canonical delta price');if(path.includes('sort=price-asc')){const prices=data.data.map(p=>Math.min(...p.variants.map(v=>v.price)));assert.deepEqual(prices,[...prices].sort((a,b)=>a-b));}if(n===0)firstMs=now()-t;if(n>=2)samples.push(now()-t);for(const p of data.data)for(const v of p.variants){assert(!('availableBase' in v)&&!('cost_price' in v));assert.equal(typeof v.store_product_id,'string');}}
  const inOrderMs=samples.map(Math.round);samples.sort((a,b)=>a-b);stats.push({path,firstMs:+firstMs.toFixed(2),medianMs:+samples[Math.floor(samples.length/2)].toFixed(2),inOrderMs,p95Ms:+samples[Math.ceil(samples.length*.95)-1].toFixed(2),maxMs:+samples.at(-1).toFixed(2),samples:samples.length});
 }
 console.log('160.3 scale actual Origin sync/list '+JSON.stringify({rows:10000,initialMs:+initialMs.toFixed(2),deltaMs:+deltaMs.toFixed(2),deltaTotalMs:+deltaTotalMs.toFixed(2),deltaRows:changes.length,publicList:stats}));
 const product=fixture.products.return,client=guestClient(origin,frontend);await client.init();
 const admin=async(method,path,body)=>expectStatus(await json(await fetch(store+'/api/v1'+path,{method,headers:{accept:'application/json',origin:fixture.storeAppOrigin,cookie:fixture.adminCookie,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)})),[200,201,204],'Store '+method+' '+path);
 const stock=async()=>Number((await qS('select on_hand::int n from stock_balances where product_id=$1',[product.storeId]))[0].n);
 const ledger=()=>admin('GET','/products/'+product.storeId+'/stock-ledger');
 const initial=await stock(),before=await ledger();assert(Array.isArray(before));assert.equal(before.length,1);assert.equal(before[0].kind,'OPENING');
 expectStatus(await client.request('PUT','/api/v1/cart/items/'+product.variantId,{quantity:1}),[200],'cart put');
 const input={items:[{variant_id:product.variantId,quantity:1}],receiver_name:'Synthetic Ledger',receiver_phone:'0907000016',province:'Thành phố Hà Nội',ward:'Phường Ba Đình',province_code:'01',ward_code:'00004',street:'Fixture address',shipping_method:'inner_city'};
 const quote=expectStatus(await client.request('POST','/api/v1/checkout/quote',input),[200],'quote');assert.equal(quote.shipping_fee_status,'final');
 const order=expectStatus(await client.request('POST','/api/v1/checkout',{...input,request_key:randomUUID(),quote_id:quote.quote_id}),[200,201],'web order');
 const [mapping]=await qS('select booking_id from origin_order_mappings where origin_order_id=$1',[order.id]);assert(mapping);assert.equal(await stock(),initial);assert.equal((await ledger()).length,1);
 const listing=await admin('GET','/bookings?q='+encodeURIComponent(product.sku));const booking=listing.items.find(b=>b.id===mapping.booking_id);assert(booking?.originShipping&&booking.canConvertDelivery);
 const shipment=await admin('POST','/delivery-invoices',{requestId:randomUUID(),warehouseId:fixture.warehouseId,bookingId:booking.id,expectedBookingVersion:booking.version,...(booking.customer?.id?{customerId:booking.customer.id}:{}),recipient:booking.originShipping.recipient,phone:booking.originShipping.phone,address:booking.originShipping.address,shippingVnd:booking.originShipping.shippingVnd,expectedTotalVnd:String(order.total),confirmed:true,lines:[{productId:product.storeId,unitId:fixture.unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:String(product.priceVnd)}]});
 assert.equal(await stock(),initial);assert.equal((await ledger()).length,1);
 const step=(to,expectedVersion)=>admin('POST','/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),expectedVersion,to,confirmed:true});
 await step('PICKING',1);await step('PICKED_UP',2);assert.equal(await stock(),initial-1);
 const picked=await ledger();assert.equal(picked.length,2);assert.deepEqual({kind:picked[0].kind,delta:picked[0].delta,before:picked[0].before,after:picked[0].after},{kind:'PICKUP',delta:-1,before:initial,after:initial-1});
 await step('IN_TRANSIT',3);await step('DELIVERED',4);assert.equal(await stock(),initial-1);assert.equal((await ledger()).length,2);
 const detail=await admin('GET','/shipments/'+shipment.id);await admin('POST','/delivery/cod',{requestId:randomUUID(),reference:'SCALE160-'+randomUUID(),confirmed:true,accountId:fixture.cashAccountId,rows:[{shipmentId:shipment.id,expectedVersion:detail.version,netVnd:detail.codRemainingVnd,feeVnd:'0'}]});
 assert.equal((await ledger()).length,2);
 const opts=await admin('GET','/shipments/'+shipment.id+'/sales-return-options');const ret=await admin('POST','/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture ledger return',confirmedSellable:true,expectedValueVnd:String(product.priceVnd),lines:[{invoiceLineId:opts.lines[0].invoiceLineId,quantity:1}]});
 assert.equal(ret.returnValueVnd,String(product.priceVnd));assert.equal(await stock(),initial);const returned=await ledger();assert.equal(returned.length,3);assert.deepEqual({kind:returned[0].kind,delta:returned[0].delta,before:returned[0].before,after:returned[0].after},{kind:'DELIVERY_RETURN',delta:1,before:initial-1,after:initial});
 const proof=await qS('select id,kind,document_id,source_movement_id,delta,quantity_before,quantity_after from stock_movements where product_id=$1 order by balance_version',[product.storeId]);
 assert.equal(proof.length,3);assert.equal(proof[1].document_id,shipment.id);assert.equal(proof[2].document_id,ret.id);assert.equal(proof[2].source_movement_id,proof[1].id);assert.equal(returned[0].id,proof[2].id);
 await fixture.sync();const final=expectStatus(await client.request('GET','/api/v1/orders/'+order.id),[200],'Order state');assert.equal(final.status,'RETURNED');
 console.log('160.3 web order delivery + return inventory ledger PASS '+JSON.stringify({opening:initial,pickup:initial-1,returned:initial,movements:proof.map(x=>({kind:x.kind,delta:x.delta}))}));
}
