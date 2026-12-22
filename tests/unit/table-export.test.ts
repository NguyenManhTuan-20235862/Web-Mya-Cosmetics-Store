import { zipEntry } from '../xlsx-zip-fixture.js';
import { describe,expect,it } from 'vitest';
import { renderExportName, renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';

describe('Safe tabular exports',()=>{
  const date=new Date('2026-12-16T18:04:00Z');
  it('writes a BOM, quoted cells and Vietnam time without mutating numbers',async()=>{
    const result=await renderTableExport('csv',['Tên','Mã','Giá','Tạo'],[
      ['=2+2','00123',-12,date],['  @mẫu','Nội dung "ghi chú", mẫu',0,null],
      ['\tThử','\rThử',null,null],['+mẫu','-mẫu',null,null],
    ]);
    expect(result.type).toBe('text/csv; charset=utf-8');
    const file=result.body.toString('utf8');
    expect(file.startsWith('\ufeff"Tên","Mã","Giá","Tạo"\r\n')).toBe(true);
    expect(file).toContain('"\'=2+2","00123",-12,"2026-12-17 01:04"');
    expect(file).toContain('"\'  @mẫu","Nội dung ""ghi chú"", mẫu",0,');
    expect(file).toContain('"\'\tThử","\'\rThử"');
    expect(file).toContain('"\'+mẫu"');
    expect(file).toContain('"\'-mẫu"');
    expect(renderExportName('HangHoa_TongQuan','csv',date)).toBe('HangHoa_TongQuan_20261217-0104.csv');
  });
  it('writes frozen headers, literal text, numeric cells and an Excel date style',async()=>{
    const result=await renderTableExport('xlsx',['Tên','Mã','Giá','Tạo'],[['=2+2 & <mẫu>','00003',-12,date]]);
    expect(result.type).toContain('spreadsheetml.sheet');
    const sheet=zipEntry(result.body,'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('ySplit="1"');
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">\'=2+2 &amp; &lt;mẫu&gt;</t>');
    expect(sheet).toContain('>00003</t>');
    expect(sheet).toContain('<c r="C2"><v>-12</v>');
    expect(sheet).toMatch(/<c r="D2" s="1"><v>\d+\.\d+<\/v>/);
    expect(sheet).not.toContain('<f>');
    expect(zipEntry(result.body,'xl/styles.xml')).toContain('dd/mm/yyyy hh:mm');
  });
  it('preserves trailing integer zeros for exact reconciliation of large stocktake amounts', async () => {
    const amounts=['998999999999001000.000000','-998999999999000000.000000','1000000000000000','999999999999999.000000'];
    const result=await renderTableExport('xlsx',['VND'],amounts.map(value=>[value]),'Kiểm kho',{decimalAmountColumns:[0]});
    const sheet=zipEntry(result.body,'xl/worksheets/sheet1.xml');
    const textAmounts=Array.from(sheet.matchAll(/<c r="A\d+" t="inlineStr"><is><t>(-?[\d.]+)<\/t>/gu),match=>match[1]!);
    expect(textAmounts).toEqual(amounts.slice(0,3));
    const net=textAmounts.slice(0,2).reduce((sum,value)=>sum+BigInt(value.replace('.','')),0n);
    expect(net).toBe(1000n * 1_000_000n);
    expect(sheet).toContain('<c r="A5"><v>999999999999999.000000</v></c>');
  });
  it('emits decimal money in XLSX, with text fallback beyond Excel precision', async () => {
    const labels=['Mã', 'Chênh lệch'];
    const rows=[['000124','-12.123456'],['000125','1000000000000001'],['000126','-1000000000000001'],
      ['000127','0.000000'],['000128',null],['000129','=1+1']] as const;
    const options={decimalAmountColumns:[1]};
    const result=await renderTableExport('xlsx',labels,rows,'Kiểm kho',options);
    const sheet=zipEntry(result.body,'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('>000124</t>');
    expect(sheet).toContain('<c r="B2"><v>-12.123456</v></c>');
    expect(sheet).toContain('<c r="B3" t="inlineStr"><is><t>1000000000000001</t>');
    expect(sheet).toContain('<c r="B4" t="inlineStr"><is><t>-1000000000000001</t>');
    expect(sheet).toContain('<c r="B5"><v>0.000000</v></c>');
    expect(sheet).toContain('<c r="B6"/>');
    expect(sheet).toContain(">'=1+1</t>");
    const csv=await renderTableExport('csv',labels,rows,'Kiểm kho',options);
    expect(csv.body).toEqual((await renderTableExport('csv',labels,rows,'Kiểm kho')).body);
  });
  it('keeps all six dangerous text prefixes literal in both formats even in trusted decimal columns',async()=>{
    const payloads=['=1+1','+1+1','-1+1','@SUM(A1:A2)','\t=1','\r=1','  \uFEFF=1','123\n'];
    const options={decimalAmountColumns:[0],numericCsv:true};
    const rows=payloads.map(value=>[value]);
    const csv=(await renderTableExport('csv',['=heading'],rows,'SEC150',options)).body.toString('utf8');
    expect(csv).toBe('\uFEFF"\'=heading"\r\n'+payloads.slice(0,7).map(value=>'"\''+value+'"\r\n').join('')+'"123\n"\r\n');
    const xlsx=await renderTableExport('xlsx',['=heading'],rows,'SEC150',options);
    const sheet=zipEntry(xlsx.body,'xl/worksheets/sheet1.xml');
    expect(sheet).toContain(">'=heading</t>");
    for(const payload of payloads.slice(0,7)) {
      expect(sheet).toContain(">'"+payload.replace('\r','&#13;')+'</t>');
    }
    expect(sheet).not.toContain('<f>');
    expect(sheet).not.toContain('<v>');
  });
});
