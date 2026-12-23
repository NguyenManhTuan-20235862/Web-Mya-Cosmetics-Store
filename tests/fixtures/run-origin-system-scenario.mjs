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
 const store=local(fixture.storeUrl,3098),origin=local(fixture.originUrl,8088),frontend=local(fixture.originFrontendOrigin,5188);
 assert.equal(fixture.disposable,true,'Runner must attest disposable isolated Store+Origin data');
 const {products,adminCookie,warehouseId,unitId,cashAccountId}=fixture;
 assert(adminCookie?.startsWith('mya_session='));
 for(const id of [warehouseId,unitId,cashAccountId])assert(uuid.test(id),'Missing fixture UUID');
 for(const key of ['rename','race','retry','cancel','return','outage']){
   assert(uuid.test(products[key]?.storeId)&&uuid.test(products[key]?.variantId),'Missing mapped fixture SKU '+key);
   assert(/^[1-9][0-9]*$/u.test(String(products[key].priceVnd)),'Fixture price invalid');
 }
 for(const key of ['sync','reconcile','fault','queryStore','queryOrigin','verifyGuards','injectOriginProjectionDrift'])assert.equal(typeof fixture[key],'function','Missing runner capability '+key);
 const queryStore=async(sql,params=[])=>rows(await fixture.queryStore(sql,params));
 const queryOrigin=async(sql,params=[])=>rows(await fixture.queryOrigin(sql,params));
 const count=async(query,sql,params=[])=>Number((await query(sql,params))[0].n);
 const originOrderCount=async()=>{
  const confirmed=await count(queryOrigin,"select count(*)::int n from store_checkout_requests where state='CONFIRMED' and confirmed_at is not null");
  const projected=await count(queryOrigin,'select count(*)::int n from store_order_projections where verified');
  const joined=await count(queryOrigin,`select count(*)::int n from store_checkout_requests r join store_order_projections p on p.origin_order_id=r.origin_order_id::text
   where r.state='CONFIRMED' and r.confirmed_at is not null and p.verified`);
  assert.equal(joined,confirmed,'Confirmed checkout missing verified projection');assert.equal(projected,confirmed,'Verified projection without confirmed checkout');
  return confirmed;
 };
 const checkoutProof=async(key)=>queryOrigin(`select r.origin_order_id::text as id,r.state,r.confirmed_at is not null as confirmed,
  p.origin_order_id is not null as projected,p.verified,p.web_status,r.cancel_key::text as cancel_key,
  r.store_request_key::text as store_request_key,r.store_cancel_key::text as store_cancel_key
  from store_checkout_requests r left join store_order_projections p on p.origin_order_id=r.origin_order_id::text where r.request_key=$1::uuid`,[key]);
 async function assertConfirmed(key,orderId,expectedState='PENDING_CONFIRMATION'){
  const proofs=await checkoutProof(key);assert.equal(proofs.length,1,'Expected one durable intent for exact browser key');
  const p=proofs[0];assert.equal(p.id,orderId);assert.equal(p.state,'CONFIRMED');assert(p.confirmed&&p.projected&&p.verified);assert.equal(p.web_status,expectedState);
  assert(uuid.test(p.store_request_key),'Missing durable machine request key');
  return p;
 }
 const storeOrderCount=()=>count(queryStore,'select count(*)::int n from origin_order_mappings');
 const stock=async(product)=>Number((await queryStore('select on_hand::int n from stock_balances where product_id=$1',[product.storeId]))[0].n);
 const linked=async(product)=>queryStore(`select m.origin_order_id, m.booking_id, b.status from origin_order_mappings m join bookings b on b.id=m.booking_id
   join booking_lines l on l.booking_id=b.id where l.product_id=$1 order by m.origin_order_id`,[product.storeId]);
 const legacy=async()=>({
  batches:await queryOrigin('select id::text,quantity::text from inventory_batches order by id'),
  movements:await count(queryOrigin,'select count(*)::int n from inventory_movements'),
  orders:await queryOrigin('select id::text,status,order_code from orders order by id'),
 });
 const adminOrigin='http://localhost:5198';
 async function storeAdmin(method,path,body){
  const response=await fetch(store+'/api/v1'+path,{method,headers:{accept:'application/json',origin:fixture.storeAppOrigin??adminOrigin,cookie:adminCookie,
    ...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  return expectStatus(await json(response),[200,201,204],'Store '+method+' '+path.split('?')[0]);
 }
 async function hydrate(product){
  const result=await fetch(origin+'/api/v1/catalog/hydrate',{method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:JSON.stringify({ids:[product.variantId]}),signal:AbortSignal.timeout(20000)});
  const response=await json(result),data=expectStatus(response,[200],'hydrate');
  assert(Array.isArray(data),'Hydrate response not product array: '+JSON.stringify({status:response.status,type:response.headers.get('content-type'),bodyKind:response.bodyKind,bodyLength:response.bodyLength,keys:response.body&&typeof response.body==='object'?Object.keys(response.body).slice(0,8):[],dataKind:data===null?'null':typeof data,redirected:result.redirected,finalPath:new URL(result.url).pathname}));
  return data.flatMap(p=>p.variants).find(v=>v.id===product.variantId);
 }
 function assertSafeVariant(variant,product,price=product.priceVnd,sku=product.sku){
  assert(variant,'Mapped variant absent');assert.equal(variant.id,product.variantId);assert.equal(variant.store_product_id,product.storeId);
  assert.equal(variant.sku,sku);assert.equal(String(variant.price),String(price));
  assert(['in','low','out',null].includes(variant.stock_status));
  for(const forbidden of ['availableBase','available_base','stock_quantity','unit_cost','avg_cost','cost'])assert(!(forbidden in variant),'Private stock/cost exposed');
 }
 async function quote(client,product,index){
  await client.init();
  const cart=await client.request('PUT','/api/v1/cart/items/'+product.variantId,{quantity:1});
  expectStatus(cart,[200],'cart put');
  const input={items:[{variant_id:product.variantId,quantity:1}],receiver_name:'Fixture customer '+index,
   receiver_phone:'09070000'+String(index).padStart(2,'0'),province:'Thành phố Hà Nội',ward:'Phường Ba Đình',
   province_code:'01',ward_code:'00004',street:'Fixture address',shipping_method:'inner_city'};
  const answer=expectStatus(await client.request('POST','/api/v1/checkout/quote',input),[200],'quote');
  assert(uuid.test(answer.quote_id),'Missing quote id');
  assert.equal(answer.shipping_fee_status,'final','Shipping fee must be explicit, not silently zero');
  assert(answer.shipping_fee!==null&&Number.isInteger(Number(answer.shipping_fee)),'Unresolved shipping fee');
  assert.equal(String(answer.subtotal),String(product.priceVnd));
  return {...input,request_key:randomUUID(),quote_id:answer.quote_id};
 }
 const checkout=(client,input)=>client.request('POST','/api/v1/checkout',input);
 const owned=async(client,id)=>expectStatus(await client.request('GET','/api/v1/orders/'+id),[200],'owned order');
 async function state(client,id,expected){
  await fixture.sync();
  const value=await owned(client,id);assert.equal(value.status,expected,'Origin state differs after real Store event sync');
  return value;
 }
 const guest=()=>guestClient(origin,frontend);
 const evidence=[];
 const mark=async phase=>{assert.deepEqual(await legacy(),baseline,'Origin legacy orders or inventory changed during '+phase);evidence.push(phase);console.log('Origin system fixture: '+phase+' PASS');};
 const baseline=await legacy();
 try{
  await fixture.fault('off');
  await fixture.sync();
  assertSafeVariant(await hydrate(products.rename),products.rename);
  const renamed=products.rename.sku+'-R',newPrice=Number(products.rename.priceVnd)+1000;
  await storeAdmin('PATCH','/products/'+products.rename.storeId,{sku:renamed,salePriceVnd:newPrice});
  await fixture.sync();assertSafeVariant(await hydrate(products.rename),products.rename,newPrice,renamed);
  const statusPath='/product-business-status/sku/'+products.rename.storeId;
  const preview=await storeAdmin('GET',statusPath+'?active=false');
  await storeAdmin('PATCH',statusPath,{active:false,confirmed:true,version:preview.version});
  await fixture.sync();assert.equal(await hydrate(products.rename),undefined,'Tombstoned variant still exposed');
  await mark('catalog stable identity, changed price and tombstone');

  assert.equal(await stock(products.race),1,'Last-item fixture must start with exactly one item');
  const a=guest(),b=guest(),inputs=await Promise.all([quote(a,products.race,11),quote(b,products.race,12)]);
  const startOrders=await originOrderCount(),startBookings=await storeOrderCount();
  const results=await Promise.all([checkout(a,inputs[0]),checkout(b,inputs[1])]);
  const accepted=results.map((r,i)=>({r,i})).filter(({r})=>[200,201].includes(r.status));
  assert.equal(accepted.length,1,'Expected one accepted Origin checkout and one refusal');
  assert([409,422].includes(results[1-accepted[0].i].status),'Last item refusal not a business conflict');
  const order=expectStatus(accepted[0].r,[200,201],'race accepted'),winner=[a,b][accepted[0].i];
  assert(uuid.test(order.id));assert.equal(order.status,'PENDING_CONFIRMATION');assert.equal((await linked(products.race)).length,1);
  assert.equal(await stock(products.race),1,'OPEN booking must not write stock');
  assert.equal(await originOrderCount(),startOrders+1);assert.equal(await storeOrderCount(),startBookings+1);
  await assertConfirmed(inputs[accepted[0].i].request_key,order.id);
  const losingProof=await checkoutProof(inputs[1-accepted[0].i].request_key);
  assert.equal(losingProof.length,1,'Concurrent rejected checkout must retain durable result');
  assert.equal(losingProof[0].state,'REJECTED');assert(!losingProof[0].confirmed&&!losingProof[0].projected);
  assert(!(await linked(products.race)).some(row=>row.origin_order_id===losingProof[0].id),'Rejected order mapped by Store');
  assert.equal((await owned(winner,order.id)).id,order.id);
  const unrelated=[a,b][1-accepted[0].i];assert.equal((await unrelated.request('GET','/api/v1/orders/'+order.id)).status,404,'Guest access leaked');
  await mark('concurrent last item and guest ownership');

  const r=guest(),retryInput=await quote(r,products.retry,13);
  const beforeRetry=[await originOrderCount(),await storeOrderCount(),await stock(products.retry)];
  await fixture.fault('drop');
  const lost=await checkout(r,retryInput);
  // The fault proxy must prove it dropped only after Store returned success.
  const dropped=await fixture.fault('off');assert(dropped?.dropped===true||dropped?.dropped>0,'No successful Store POST response was actually dropped');
  let recovered;
  if([200,201].includes(lost.status))recovered=expectStatus(lost,[200,201],'client internal retry');
  else{
   assert([409,422,500,502,503,504].includes(lost.status),'Lost-response recovery returned unexpected status');
   const lookup=await r.request('GET','/api/v1/checkout/requests/'+retryInput.request_key);
   recovered=[200,201].includes(lookup.status)?expectStatus(lookup,[200,201],'recovery lookup'):expectStatus(await checkout(r,retryInput),[200,201],'same-key recovery');
  }
  assert(uuid.test(recovered.id));assert.equal(recovered.status,'PENDING_CONFIRMATION');
  const retryProof=await assertConfirmed(retryInput.request_key,recovered.id);
  const replay=expectStatus(await checkout(r,retryInput),[200,201],'same key replay');assert.equal(replay.id,recovered.id);
  assert.equal((await assertConfirmed(retryInput.request_key,recovered.id)).store_request_key,retryProof.store_request_key,'Replay allocated a different machine key');
  assert.equal(await originOrderCount(),beforeRetry[0]+1);assert.equal(await storeOrderCount(),beforeRetry[1]+1);
  assert.equal((await linked(products.retry)).length,1);assert.equal(await stock(products.retry),beforeRetry[2]);
  await mark('accepted response loss, durable same-key recovery and replay');

  const o=guest(),outageInput=await quote(o,products.outage,14);
  const beforeOutage=[await originOrderCount(),await storeOrderCount(),await stock(products.outage)];
  await fixture.fault('outage');
  const unavailable=await checkout(o,outageInput);assert(![200,201,202].includes(unavailable.status),'Origin must not accept pending/local checkout during Store outage');
  assert([503,504].includes(unavailable.status),'Store outage must explicitly signal temporary unavailability, got HTTP '+unavailable.status);
  assert.equal(await originOrderCount(),beforeOutage[0]);assert.equal(await storeOrderCount(),beforeOutage[1]);
  assert.equal((await linked(products.outage)).length,0);assert.equal(await stock(products.outage),beforeOutage[2]);
  const unresolved=await checkoutProof(outageInput.request_key);assert.equal(unresolved.length,1,'Unknown result must retain durable intent');
  assert.equal(unresolved[0].state,'PENDING_RESULT');assert(!unresolved[0].confirmed&&!unresolved[0].projected);
  assert(uuid.test(unresolved[0].store_request_key),'Outage lost the retry key');
  // Test storefront has no successful proof while the service is unavailable.
  const unverified=await o.request('GET','/api/v1/checkout/requests/'+outageInput.request_key);
  assert(![200,201,202].includes(unverified.status),'Outage returned order success from lookup');
  await fixture.fault('off');
  await mark('Store outage blocks web acceptance without local orders');

  const c=guest(),cancelInput=await quote(c,products.cancel,15);
  const cancelledOrder=expectStatus(await checkout(c,cancelInput),[200,201],'create for cancel');
  await assertConfirmed(cancelInput.request_key,cancelledOrder.id);
  const cancelStock=await stock(products.cancel),cancelKey=randomUUID();
  const cancelBody={request_key:cancelKey,expected_version:String(cancelledOrder.version)};
  const cancelPath='/api/v1/orders/'+cancelledOrder.id+'/cancel';
  const cancelled=expectStatus(await c.request('POST',cancelPath,cancelBody),[200,201],'customer cancel');
  assert.equal(cancelled.status,'CANCELLED');
  assert.equal(expectStatus(await c.request('POST',cancelPath,cancelBody),[200,201],'cancel replay').id,cancelledOrder.id);
  await state(c,cancelledOrder.id,'CANCELLED');
  const cancelProof=await assertConfirmed(cancelInput.request_key,cancelledOrder.id,'CANCELLED');assert.equal(cancelProof.cancel_key,cancelKey);assert(uuid.test(cancelProof.store_cancel_key));
  assert.equal((await linked(products.cancel))[0].status,'CANCELLED');assert.equal(await stock(products.cancel),cancelStock);
  await mark('customer cancellation and replay without stock movement');

  const d=guest(),returnInput=await quote(d,products.return,16);
  const deliveryOrder=expectStatus(await checkout(d,returnInput),[200,201],'create delivery order');
  await assertConfirmed(returnInput.request_key,deliveryOrder.id);
  const startStock=await stock(products.return);
  const [mapping]=await linked(products.return);assert(mapping);
  const bookingList=await storeAdmin('GET','/bookings?q='+encodeURIComponent(products.return.sku));
  const booking=bookingList.items.find(x=>x.id===mapping.booking_id);
  assert(booking?.originShipping&&booking.canConvertDelivery,'Web booking cannot be converted');
  const shipment=await storeAdmin('POST','/delivery-invoices',{
   requestId:randomUUID(),warehouseId,bookingId:booking.id,expectedBookingVersion:booking.version,
   ...(booking.customer?.id?{customerId:booking.customer.id}:{}),
   recipient:booking.originShipping.recipient,phone:booking.originShipping.phone,address:booking.originShipping.address,
   shippingVnd:booking.originShipping.shippingVnd,expectedTotalVnd:String(deliveryOrder.total),confirmed:true,
   lines:[{productId:products.return.storeId,unitId,quantity:1,expectedFactor:1,expectedUnitPriceVnd:String(products.return.priceVnd)}],
  });
  await state(d,deliveryOrder.id,'PREPARING');assert.equal(await stock(products.return),startStock);
  const step=(to,expectedVersion)=>storeAdmin('POST','/shipments/'+shipment.id+'/transitions',{requestId:randomUUID(),expectedVersion,to,confirmed:true});
  await step('PICKING',1);await step('PICKED_UP',2);
  await state(d,deliveryOrder.id,'SHIPPING');assert.equal(await stock(products.return),startStock-1);
  await step('IN_TRANSIT',3);await step('DELIVERED',4);await state(d,deliveryOrder.id,'DELIVERED');
  const detail=await storeAdmin('GET','/shipments/'+shipment.id);
  await storeAdmin('POST','/delivery/cod',{requestId:randomUUID(),reference:'FIXTURE-158-'+randomUUID(),confirmed:true,accountId:cashAccountId,
    rows:[{shipmentId:shipment.id,expectedVersion:detail.version,netVnd:detail.codRemainingVnd,feeVnd:'0'}]});
  const options=await storeAdmin('GET','/shipments/'+shipment.id+'/sales-return-options');
  assert.equal(options.lines.length,1);
  const ret=await storeAdmin('POST','/shipments/'+shipment.id+'/sales-returns',{requestId:randomUUID(),reason:'Fixture delivered customer return',confirmedSellable:true,
   expectedValueVnd:String(products.return.priceVnd),lines:[{invoiceLineId:options.lines[0].invoiceLineId,quantity:1}]});
  assert.equal(ret.returnValueVnd,String(products.return.priceVnd));
  await state(d,deliveryOrder.id,'RETURNED');await assertConfirmed(returnInput.request_key,deliveryOrder.id,'RETURNED');assert.equal(await stock(products.return),startStock);
  assert.equal((await linked(products.return)).length,1);
  await mark('six web statuses through real Store sale, COD and delivered return');

  // Compare completed same-watermark manifests; corrupt only one disposable
  // cached price without touching source Store, then verify durable drift + no repair.
  await fixture.sync();
  const aligned=await fixture.reconcile();
  assert.equal(aligned.status,'MATCHED','Initial reconciliation did not prove same-watermark match');
  const beforeDrift=await fixture.injectOriginProjectionDrift(products.return.storeId);
  const drift=await fixture.reconcile();
  assert.equal(drift.status,'DRIFT','Verified price mismatch must produce drift');
  assert(drift.mismatches>0,'Missing verified drift details');
  const unchanged=await hydrate(products.return);
  assert.equal(String(unchanged.price),String(beforeDrift.corruptedPrice),'Reconciliation silently repaired Origin cache');
  const source=await queryStore('select sale_price_vnd::text price from products where id=$1',[products.return.storeId]);
  assert.equal(source[0].price,String(products.return.priceVnd),'Reconciliation changed Store source');
  await fixture.verifyGuards();
  assert.deepEqual(await legacy(),baseline,'Origin legacy orders or inventory changed while Store owns inventory');
  await mark('same-watermark drift report, no auto-repair and legacy write guards');
  return {passed:evidence.length,phases:evidence};
 }finally{await fixture.fault('off');}
}
