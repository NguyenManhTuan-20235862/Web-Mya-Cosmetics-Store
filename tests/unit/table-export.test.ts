import { inflateRawSync } from 'node:zlib';
import { describe,expect,it } from 'vitest';
import { renderExportName, renderTableExport } from '../../apps/server/src/modules/common-export/table-export.js';

export function zipEntry(zip:Buffer,wanted:string){
  for(let pos=0;zip.readUInt32LE(pos)===0x04034b50;){
    const size=zip.readUInt32LE(pos+18),nameSize=zip.readUInt16LE(pos+26),extra=zip.readUInt16LE(pos+28);
    const name=zip.toString('ascii',pos+30,pos+30+nameSize);
    const data=pos+30+nameSize+extra;
    if(name===wanted)return inflateRawSync(zip.subarray(data,data+size)).toString('utf8');
    pos=data+size;
  }
  throw new Error('Missing ZIP entry: '+wanted);
}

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
});
