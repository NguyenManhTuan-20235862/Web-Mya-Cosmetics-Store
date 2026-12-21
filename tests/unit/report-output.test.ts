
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
