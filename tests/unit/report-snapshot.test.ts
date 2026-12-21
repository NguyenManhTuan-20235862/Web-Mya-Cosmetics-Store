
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
