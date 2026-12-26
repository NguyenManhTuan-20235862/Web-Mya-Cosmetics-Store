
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
it('exports filter names and grouped goods in revenue order, never raw identifiers',async()=>{
  const customer='00000000-0000-4000-8000-000000000001',seller='00000000-0000-4000-8000-000000000002';
  const at=new Date('2026-12-22T00:00:00Z'),projection={money:true,columns:[],notes:[]},store=new ReportSnapshots();
  const sales=store.create({id:'a',role:'ADMIN'},{report:'SALES_TIME',from:'2026-12-21',to:'2026-12-21',customerId:customer,sellerIds:[seller],saleMethod:'POS'},[],at,projection,{[customer]:'Hồ Khánh'});
  const html=reportHtml(sales);
  expect(html).toContain('Khách hàng: Hồ Khánh');expect(html).toContain('Người bán: Không rõ tên (00000000)');expect(html).toContain('Phương thức bán: Tại quầy');
  expect(html).not.toContain(customer);
  const goods=store.create({id:'a',role:'ADMIN'},{report:'GOODS_SALES',from:'2026-12-20',to:'2026-12-21',groupBy:'GROUP'},
    [{id:'x',code:'NHIEU',label:'x',at:'2026-12-21T01:00:00Z',amountVnd:'1000000'},{id:'y',code:'IT',label:'y',at:'2026-12-20T01:00:00Z',amountVnd:'100000'}],at,projection);
  const csv=(await renderReportOutput(goods,{format:'csv',orientation:'portrait'})).body.toString();
  expect(csv.indexOf('NHIEU')).toBeLessThan(csv.indexOf('"IT"'));expect(csv).toContain('Nhóm hàng');
});

it('172.2 AC-REPORT-009: escapes snapshot store name in the PDF HTML and literal spreadsheet cells',async()=>{
  const name='= Mỹ phẩm & <Thử> "Đẹp"';
  const s=new ReportSnapshots().create({id:'a',role:'ADMIN'},{report:'DAILY_SALES',from:'2026-12-21',to:'2026-12-21'},[],
    new Date('2026-12-22T00:00:00Z'),{money:true,columns:[],notes:[]},{},name);
  const html=reportHtml(s);
  expect(html).toContain('<h1>= Mỹ phẩm &amp; &lt;Thử&gt; &quot;Đẹp&quot; · Cuối ngày · Bán hàng</h1>');
  expect(html).not.toContain('<Thử>');
  const csv=(await renderReportOutput(s,{format:'csv',orientation:'portrait'})).body.toString();
  expect(csv).toContain('"Cửa hàng","\'= Mỹ phẩm & <Thử> ""Đẹp"""');
  const xlsx=zipEntry((await renderReportOutput(s,{format:'xlsx',orientation:'portrait'})).body,'xl/worksheets/sheet1.xml');
  expect(xlsx).toContain("'= Mỹ phẩm &amp; &lt;Thử&gt; &quot;Đẹp&quot;");
  expect(xlsx).not.toContain('<f>');
});
