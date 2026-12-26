import {expect,it} from 'vitest';
import {printTemplates,templateHtml,type TemplateKind} from '../../apps/server/src/modules/documents/print-templates.js';
import type {PrintFormat} from '../../apps/server/src/modules/documents/print-pdf.js';

const expected:Array<[TemplateKind,PrintFormat,string,string[]]>=[
 ['POS_INVOICE','A4','Khách hàng:',['Tổng hóa đơn','Đã thu','Còn phải thu']],
 ['POS_INVOICE','K80','Khách hàng:',['Tổng hóa đơn','Đã thu','Còn phải thu']],
 ['SALES_RETURN','A4','Khách hàng:',['Tổng trả hàng','Phải hoàn tiền','Đã hoàn tiền','Còn phải hoàn']],
 ['SALES_RETURN','K80','Khách hàng:',['Tổng trả hàng','Phải hoàn tiền','Đã hoàn tiền','Còn phải hoàn']],
 ['BOOKING','A4','Khách hàng:',['Tổng phiếu đặt','Đã nhận cọc ròng','Còn phải trả theo phiếu đặt']],
 ['SHIPMENT','A4','Người nhận:',['Tổng tiền hàng','Phí giao hàng','Tổng hóa đơn','Còn phải thu (COD)']],
 ['RECEIPT','A4','Nhà cung cấp:',['Tổng tiền']],
 ['PURCHASE_RETURN','A4','Nhà cung cấp:',['Tổng giá trị trả']],
 ['STOCKTAKE','A4','Kho:',['Tồn trước','Thực tế','Chênh']],
 ['CASH_RECEIPT','A4','Người nộp:',['Số tiền']],
 ['CASH_PAYMENT','A4','Người nhận:',['Số tiền']],
];
it('uses only the eleven supported safe preview combinations',()=>{
  expect(printTemplates).toHaveLength(9);
  expect(printTemplates.flatMap(t=>t.formats.map(f=>[t.kind,f]))).toEqual(expected.map(([kind,format])=>[kind,format]));
  expect(()=>templateHtml('RECEIPT','K80')).toThrow('Unsupported template format');
});
for(const [kind,format,party,labels] of expected)it(`171.6 FE-37 ${kind}/${format} displays authentic labels and fixed watermark`,()=>{
  const html=templateHtml(kind,format);
  expect(html).toContain('Bản in thử');expect(html).toContain('Không phải chứng từ');expect(html).not.toContain('<script');expect(html).not.toContain('data:image/gif');
  expect(html).toContain(party);
  for(const label of labels)expect(html).toContain(label+'</th>');
  if(kind==='CASH_RECEIPT'||kind==='CASH_PAYMENT'){
    expect(html).not.toMatch(/Tổng tiền hàng|Còn phải trả|Khách hàng:/u);
    expect(html.match(/<table class="totals"><tbody>/gu)).toHaveLength(1);
    expect(html).toContain('<th>Số tiền</th><td class="num">200.000');
    expect(html).toContain('Quỹ: Quỹ mẫu');
  }
  if(kind==='STOCKTAKE'){
    expect(html).not.toContain('Khách hàng');
    expect(html).not.toContain('<table class="totals">');
  }
});
