
import {expect,it} from 'vitest';
import {ReportSnapshots,sampleSource} from '../../apps/server/src/modules/reports/snapshots.js';
import {renderReportOutput,reportHtml} from '../../apps/server/src/modules/reports/output.js';
import {zipEntry} from '../xlsx-zip-fixture.js';

it('exports the complete immutable snapshot, with literal formula-like text and numeric VND',async()=>{
  const at=new Date('2026-12-22T12:00:00+07:00');
  const rows=sampleSource(at);
  rows[1]!.label='<script>no</script>';
  const s=new ReportSnapshots().create({id:'a',role:'ADMIN'},{report:'ENGINE_SAMPLE',from:'2026-12-21',to:'2026-12-21'},rows,at);
  const x=await renderReportOutput(s,{format:'xlsx',orientation:'portrait'});
  const sheet=zipEntry(x.body,'xl/worksheets/sheet1.xml');
  expect(sheet).toContain('MAU024');
  expect(sheet).toContain('<c r="D2"><v>10000</v></c>');
  expect(sheet).toContain("'= Mẫu văn bản");
  expect(sheet).not.toContain('<f>');
  expect(sheet).toContain('215000');
  const c=await renderReportOutput(s,{format:'csv',orientation:'portrait'});
  expect(c.body.subarray(0,3)).toEqual(Buffer.from([239,187,191]));
  expect(c.body.toString()).toContain(',-15000');
  expect(reportHtml(s)).toContain('&lt;script&gt;no&lt;/script&gt;');
  expect(reportHtml(s)).not.toContain('<script>');
});

it('keeps signed decimal CSV cells exact and protects formula-like text',async()=>{
  const {renderTableExport}=await import('../../apps/server/src/modules/common-export/table-export.js');
  const csv=await renderTableExport('csv',['value','text'],[
    ['-100000000.000000','-100000000.000000'],['-123456789012345678.123400','=1+1'],['-1+1','@test'],
  ],'Report',{numericCsv:true,decimalAmountColumns:[0]});
  expect(csv.body.toString().split('\r\n').slice(1,4)).toEqual([
    "-100000000,\"'-100000000.000000\"","-123456789012345678.1234,\"'=1+1\"","\"'-1+1\",\"'@test\"",
  ]);
});

it('exports negative historical cost as a number and preserves SKU as text',async()=>{
  const s=new ReportSnapshots().create({id:'a',role:'ADMIN'},
    {report:'DAILY_GOODS',from:'2026-12-21',to:'2026-12-21'},
    [{id:'r',code:'TH01',label:'Trả',at:'2026-12-21T00:00:00Z',amountVnd:'-150000000',values:['-001','-100000000.000000']}],
    new Date('2026-12-22T00:00:00Z'),{money:true,columns:[{label:'SKU',money:false},{label:'Giá vốn',money:false,numeric:true}],notes:[]});
  const csv=await renderReportOutput(s,{format:'csv',orientation:'portrait'});
  expect(csv.body.toString()).toContain(",-150000000,\"'-001\",-100000000\r\n");
});