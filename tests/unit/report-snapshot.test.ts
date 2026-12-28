
import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {ReportSnapshots,reportPage,sampleSource,summarizeReport} from '../../apps/server/src/modules/reports/snapshots.js';

const actor={id:'fixture',role:'ADMIN' as const,permissions:['test.view']};
const at=new Date('2026-12-22T12:00:00+07:00');
const filter={report:'ENGINE_SAMPLE' as const,from:'2026-12-21',to:'2026-12-21'};
it('keeps totals and signed series the same across pages and find, and freezes source choice',()=>{
  const store=new ReportSnapshots();
  const source=sampleSource(at);
  const snapshot=store.create(actor,filter,source,at);
  source[0]!.amountVnd='999999';
  expect(reportPage(snapshot,{page:1})).toMatchObject({count:24,totalVnd:'215000',series:[{day:'2026-12-21',amountVnd:'215000'}]});
  expect(reportPage(snapshot,{page:2}).rows).toHaveLength(4);
  expect(reportPage(snapshot,{page:1,find:'MAU001'})).toMatchObject({matched:1,totalVnd:'215000'});
  expect(()=>reportPage(snapshot,{page:3})).toThrow();
});
it('blocks another owner, rejects changed grants and expires at TTL',()=>{
  const store=new ReportSnapshots();
  const s=store.create(actor,filter,sampleSource(at),at);
  expect(()=>store.read({...actor,id:'other'},s.id,+at)).toThrow(/Không tìm/);
  expect(()=>store.read({...actor,permissions:[]},s.id,+at)).toThrow(/không còn/);
  const next=store.create(actor,filter,sampleSource(at),at);
  expect(()=>store.read(actor,next.id,+at+600_000)).toThrow(/không còn/);
});
it('keeps unavailable amounts distinct from zero and rejects an oversized snapshot',()=>{
  expect(summarizeReport([{id:randomUUID(),code:'N/A',label:'Lỗi nguồn thử',at:at.toISOString(),amountVnd:null}])).toMatchObject({totalVnd:null});
  expect(summarizeReport([])).toEqual({totalVnd:'0',series:[]});
  const rows=Array.from({length:50001},()=>({id:randomUUID(),code:'x',label:'x',at:'2026-12-21T08:00:00+07:00',amountVnd:'0'}));
  expect(()=>new ReportSnapshots().create(actor,filter,rows,at)).toThrow(/Thu hẹp/);
});

it('finds visible Vietnam time and both formatted and raw VND without matching UTC',()=>{
  const s=new ReportSnapshots().create(actor,filter,[{id:'r',code:'TH01',label:'Trả hàng',
    at:'2026-12-20T17:15:00.000Z',amountVnd:'-150000000'}],at);
  for(const find of ['00:15','21/12/26','150.000.000','150000000','-150.000.000 ₫','tra hang'])
    expect(reportPage(s,{page:1,find})).toMatchObject({matched:1,totalVnd:'-150000000'});
  expect(reportPage(s,{page:1,find:'17:15'}).matched).toBe(0);
});

it('matches additional visible money columns in daily sales',()=>{
  const s=new ReportSnapshots().create(actor,{...filter,report:'DAILY_SALES'},
    [{id:'i',code:'HD01',label:'Bán',at:'2026-12-21T00:00:00Z',amountVnd:'20000',values:['12500']}],
    at,{money:true,columns:[{label:'Đã thu',money:true}],notes:[]});
  expect(reportPage(s,{page:1,find:'12.500 ₫'})).toMatchObject({matched:1,totalVnd:'20000'});
});
it('ranks the snapshot independent of find/page and strips hidden money from rows, statistics and chart',()=>{
  const rows=Array.from({length:22},(_,i)=>({id:randomUUID(),code:'R'+i,label:'Example',at:'2026-12-21T00:00:00Z',
    amountVnd:i===21?null:String(i),values:[String(i),'unit']}));
  const projection={columns:[{label:'Money',money:true},{label:'Unit',money:false}],money:true,notes:[],stats:[{label:'Sensitive',value:'10000000'}]};
  const adminSnapshot=new ReportSnapshots().create(actor,{...filter,report:'SALES_TIME'},rows,at,projection);
  const top=reportPage(adminSnapshot,{page:1,find:'R1'}).top10;
  expect(top?.map(r=>r.amountVnd)).toEqual(['20','19','18','17','16','15','14','13','12','11']);
  expect(reportPage(adminSnapshot,{page:2}).top10).toEqual(top);
  const staff={id:'staff',role:'STAFF' as const,permissions:['report.daily.view']};
  const safe=new ReportSnapshots().create(staff,{...filter,report:'DAILY_SALES'},rows,at,projection);
  expect(reportPage(safe,{page:1})).toMatchObject({totalVnd:null,series:[],top10:[],projection:{money:false,columns:[{label:'Unit',money:false}],stats:[]}});
  expect(safe.rows.every(r=>r.amountVnd===null&&r.values?.length===1)).toBe(true);
  expect(()=>new ReportSnapshots().create(staff,{...filter,report:'SALES_TIME'},rows,at,projection)).toThrow();
});
it('keeps grouped goods rows in net revenue order and never invents a daily series from the latest sale',()=>{
  const rows=[{id:'a',code:'A',label:'A',at:'2026-12-21T08:00:00Z',amountVnd:'1000000'},{id:'b',code:'B',label:'B',at:'2026-12-20T08:00:00Z',amountVnd:'100000'}];
  const s=new ReportSnapshots().create(actor,{report:'GOODS_SALES',from:'2026-12-20',to:'2026-12-21'},rows,at,{money:true,columns:[],notes:[]});
  expect(reportPage(s,{page:1})).toMatchObject({rows:[{code:'A'},{code:'B'}],series:[],totalVnd:'1100000'});
});

it('evicts the oldest unpinned snapshot for the fifth owner, preserves exports and always rechecks ownership/TTL',()=>{
  const store=new ReportSnapshots();
  const owners=Array.from({length:6},(_,i)=>({...actor,id:'actor-'+i}));
  const items=owners.slice(0,4).map(owner=>store.create(owner,filter,sampleSource(at),at));
  store.pin(items[0]!.id);
  const fifth=store.create(owners[4]!,filter,sampleSource(at),at);
  expect(store.read(owners[0]!,items[0]!.id,+at).id).toBe(items[0]!.id);
  expect(()=>store.read(owners[1]!,items[1]!.id,+at)).toThrow(/Hãy làm mới/);
  expect(store.read(owners[2]!,items[2]!.id,+at).id).toBe(items[2]!.id);
  expect(store.read(owners[4]!,fifth.id,+at).id).toBe(fifth.id);
  expect(()=>store.read(owners[5]!,fifth.id,+at)).toThrow(/Không tìm/);
  store.unpin(items[0]!.id);
  store.create(owners[5]!,filter,sampleSource(at),at);
  expect(()=>store.read(owners[0]!,items[0]!.id,+at)).toThrow(/Hãy làm mới/);
  expect(()=>store.read(owners[4]!,fifth.id,+at+600_000)).toThrow(/không còn/);
});

it('175.3 retains exact signed six-decimal inventory valuation, search and snapshot order',()=>{
  const rows=[{id:'z',code:'INV-A',label:'Kho A',at:'2026-12-21T08:00:00Z',amountVnd:'-0.000001'},{id:'a',code:'INV-B',label:'Kho B',at:'2026-12-21T08:00:00Z',amountVnd:'1000.123456'}];
  const s=new ReportSnapshots().create(actor,{report:'GOODS_STOCK_VALUE',from:'2026-12-21',to:'2026-12-21'},rows,at,{money:true,columns:[],notes:[]});
  const page=reportPage(s,{page:1});expect(page.totalVnd).toBe('1000.123455');expect(page.rows.map(x=>x.id)).toEqual(['z','a']);expect(page.series).toEqual([]);
  expect(reportPage(s,{page:1,find:'-0,000001 ₫'}).matched).toBe(1);
  expect(reportPage(s,{page:1,find:'1.000,123456 ₫'}).matched).toBe(1);
  expect(new ReportSnapshots().create(actor,{report:'GOODS_STOCK_VALUE',from:'2026-12-21',to:'2026-12-21'},[],at,{money:true,columns:[],notes:[]}).totalVnd).toBe('0.000000');
});
it('175.4 inventory quantities have no currency, retain Admin-only stats and stable ledger order',()=>{
 const rows=[{id:'z',code:'NK',label:'Hộp',at:'2026-12-21T08:00:00Z',amountVnd:null,values:['3']},{id:'a',code:'HD',label:'Hộp',at:'2026-12-21T08:00:00Z',amountVnd:null,values:['1']}];
 const input={report:'GOODS_STOCK_DETAIL' as const,from:'2026-12-21',to:'2026-12-21'};
 const projection={money:false,notes:[],columns:[{label:'SL',money:false,numeric:true}],stats:[{label:'SL · Hộp',value:'2'}]};
 const s=new ReportSnapshots().create(actor,input,rows,at,projection);
 expect(reportPage(s,{page:1})).toMatchObject({totalVnd:null,series:[],top10:[],projection:{money:false,stats:projection.stats},rows:[{id:'z'},{id:'a'}]});
 for(const report of ['SALES_DISCOUNTS','SALES_EMPLOYEES','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL'] as const)
  expect(()=>new ReportSnapshots().create({id:'s',role:'STAFF',permissions:['report.daily.view','report.daily.money']},{...input,report},rows,at,projection)).toThrow();
});
