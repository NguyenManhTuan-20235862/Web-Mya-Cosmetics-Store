
import {expect,it} from 'vitest';
import {reportInput,reportWindow,requireReportSample} from '../../apps/server/src/modules/reports/contract.js';
it('checks Vietnam midnight, inclusive days and exclusive minutes',()=>{
  const v=reportInput.parse({report:'ENGINE_SAMPLE',from:'2024-02-29',to:'2024-02-29',fromTime:'23:59',untilTime:'24:00'});
  expect(reportWindow(v,new Date('2024-03-02T00:00:00Z'))).toEqual({
    lower:new Date('2024-02-29T16:59:00Z'),upper:new Date('2024-02-29T17:00:00Z')});
  for(const invalid of [{...v,to:'2024-03-01'},{...v,to:'2023-02-29'},{...v,basis:'cash'},{...v,untilTime:'23:59'},
    {report:'ENGINE_SAMPLE',from:'2024-03-01',to:'2024-04-01'}])expect(reportInput.safeParse(invalid).success).toBe(false);
});
it('denies Staff and uses a stable access signature',()=>{
  expect(()=>requireReportSample({id:'s',role:'STAFF',permissions:['report.daily.view']})).toThrow();
  expect(requireReportSample({id:'a',role:'ADMIN',permissions:['b','a','a']}))
    .toBe(requireReportSample({id:'a',role:'ADMIN',permissions:['a','b']}));
});
