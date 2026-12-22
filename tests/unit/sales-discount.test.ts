import { expect, it } from 'vitest';
import { assertSalesPricingUnchanged, priceSalesDocument, salesRefundForQuantity } from '../../apps/server/src/modules/sales/sales-discount.js';

it('applies line VND and percent then document discount, with exact residual on last row', () => {
  const snapshot = priceSalesDocument([
    { lineId:'a',quantity:2,unitPriceVnd:'250000',discount:{kind:'PERCENT',value:'10'} },
    { lineId:'b',quantity:1,unitPriceVnd:'550000',discount:{kind:'AMOUNT',value:'50000'} },
  ], {kind:'AMOUNT',value:'100000'});
  expect(snapshot).toMatchObject({grossVnd:'1050000',lineDiscountVnd:'100000',merchandiseVnd:'950000',
    documentDiscountVnd:'100000',payableVnd:'850000',lines:[
      {lineId:'a',grossVnd:'500000',lineDiscountVnd:'50000',allocatedDiscountVnd:'47368',netVnd:'402632'},
      {lineId:'b',grossVnd:'550000',lineDiscountVnd:'50000',allocatedDiscountVnd:'52632',netVnd:'447368'},
    ]});
  const small = priceSalesDocument(['a','b','c'].map(lineId=>({lineId, quantity:1, unitPriceVnd:'1'})),{kind:'AMOUNT',value:'1'});
  expect(small.lines.map(line=>line.allocatedDiscountVnd)).toEqual(['0','0','1']);
  const round = priceSalesDocument([{lineId:'a',quantity:1,unitPriceVnd:'1',discount:{kind:'PERCENT',value:'50'}}]);
  expect(round.payableVnd).toBe('0');
});

it('preserves zero rows and conserves discounts if a zero final row cannot absorb residual', () => {
  const zeros = priceSalesDocument([{lineId:'a',quantity:1,unitPriceVnd:'0'}],{kind:'PERCENT',value:'100'});
  expect(zeros).toMatchObject({grossVnd:'0',payableVnd:'0',documentDiscountVnd:'0',lines:[{netVnd:'0',allocatedDiscountVnd:'0'}]});
  const rows=['a','b','c','d'].map((lineId,i)=>({lineId,quantity:1,unitPriceVnd:i===3?'0':'1'}));
  const low=priceSalesDocument(rows,{kind:'AMOUNT',value:'1'});
  const high=priceSalesDocument(rows,{kind:'AMOUNT',value:'2'});
  expect(low.lines.map(line=>line.allocatedDiscountVnd)).toEqual(['0','0','1','0']);
  expect(high.lines.map(line=>line.allocatedDiscountVnd)).toEqual(['1','1','0','0']);
  expect(high.payableVnd).toBe('1');
});

it('rejects negative, malformed, over-limit, duplicate and overflow inputs including zero gross', () => {
  const row={lineId:'a',quantity:1,unitPriceVnd:'100'};
  for(const input of [
    {kind:'AMOUNT' as const,value:'-1'}, {kind:'AMOUNT' as const,value:'101'},
    {kind:'AMOUNT' as const,value:'0.01'}, {kind:'PERCENT' as const,value:'100.000001'},
    {kind:'PERCENT' as const,value:'1e1'},
  ]) expect(()=>priceSalesDocument([row],input)).toThrow();
  expect(()=>priceSalesDocument([{...row,discount:{kind:'AMOUNT',value:'101'}}])).toThrow();
  expect(()=>priceSalesDocument([{...row,unitPriceVnd:'0'}],{kind:'AMOUNT',value:'1'})).toThrow();
  expect(()=>priceSalesDocument([row,row])).toThrow();
  expect(()=>priceSalesDocument([{...row,quantity:2,unitPriceVnd:'999999999999999999'}])).toThrow();
  expect(priceSalesDocument([{...row,unitPriceVnd:'999999999999999999'}],{kind:'PERCENT',value:'0.000001'})).toMatchObject({
    documentDiscountVnd:'10000000000',payableVnd:'999999989999999999',
  });
});

it('keeps snapshotted input immutable and detects same-total repricing/reordered rows', () => {
  const input=[{lineId:'a', quantity:1, unitPriceVnd:'20',discount:{kind:'AMOUNT' as const,value:'3'}},
    {lineId:'b',quantity:1,unitPriceVnd:'10',discount:{kind:'AMOUNT' as const,value:'1'}}];
  const saved=priceSalesDocument(input);
  input[0]!.unitPriceVnd='19';input[1]!.unitPriceVnd='11';input[0]!.discount.value='2';input[1]!.discount.value='2';
  const current=priceSalesDocument(input);
  expect(current.payableVnd).toBe(saved.payableVnd);
  expect(saved.lines[0]).toMatchObject({unitPriceVnd:'20',discount:{value:'3'}});
  expect(Object.isFrozen(saved.lines[0]!.discount)).toBe(true);
  expect(()=>assertSalesPricingUnchanged(saved,saved)).not.toThrow();
  const reordered=JSON.parse(JSON.stringify(saved,(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)
    ?Object.fromEntries(Object.entries(value).reverse()):value));
  expect(()=>assertSalesPricingUnchanged(saved,reordered)).not.toThrow();
  expect(()=>assertSalesPricingUnchanged(saved,current)).toThrow('Giá hoặc giảm giá đã thay đổi');
  expect(()=>assertSalesPricingUnchanged(current,priceSalesDocument([...input].reverse()))).toThrow();
});

it('allocates partial returns against immutable discounted net without rounding leakage', () => {
  const line=priceSalesDocument([{lineId:'a',quantity:3,unitPriceVnd:'10'}],{kind:'AMOUNT',value:'1'}).lines[0]!;
  expect([0,1,2].map(earlier=>salesRefundForQuantity(line,earlier,1))).toEqual(['10','9','10']);
  expect(salesRefundForQuantity(line,0,3)).toBe('29');
  expect(()=>salesRefundForQuantity(line,2,2)).toThrow('Số lượng trả vượt');
});
