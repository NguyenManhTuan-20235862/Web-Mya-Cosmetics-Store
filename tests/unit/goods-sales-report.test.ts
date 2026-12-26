import {expect,it} from 'vitest';
import {ReportSnapshots,reportPage} from '../../apps/server/src/modules/reports/snapshots.js';
import {projectGoodsSales} from '../../apps/server/src/modules/reports/goods-sales.js';
const at=new Date('2026-12-22T17:00:00Z');
const make=(overrides:Partial<Parameters<typeof projectGoodsSales>[0][number]>={})=>({productId:'sku-a',sku:'A',name:'Alpha',unitId:'pack',unit:'Hộp',baseId:'each',baseUnit:'Cái',groupId:'product-1',groupName:'Product 1',categoryId:'category-1',categoryName:'Category 1',quantity:'2',quantityBase:'10',amount:'180000',returned:false,at,...overrides});
it('AC-RGOODS-009/010/011/024–027: groups immutable historical quantity conversions, exact discount allocation and negative return values without mixing units',()=>{
 const facts=[make(),make({productId:'sku-b',sku:'B',name:'Beta',unitId:'each',unit:'Cái',quantity:'15',quantityBase:'15',amount:'270000'}),make({returned:true,quantity:'1',quantityBase:'5',amount:'90000'}),make({productId:'sku-c',sku:'C',baseId:'ml',baseUnit:'ml',unitId:'ml',unit:'ml',quantity:'3',quantityBase:'3',amount:'100'})];
 const raw=projectGoodsSales(facts,'SKU');expect(raw.rows).toHaveLength(3);
 const grouped=projectGoodsSales(facts,'PRODUCT');expect(grouped.rows).toHaveLength(2);expect(grouped.rows[0]).toMatchObject({label:'Product 1',amountVnd:'360000',values:['Cái','25','450000','5','-90000']});
 expect(grouped.quantityTop).toEqual([{label:'Product 1',unit:'Cái',quantity:'20'},{label:'Product 1',unit:'ml',quantity:'3'}]);
 expect(projectGoodsSales(facts,'GROUP').rows[0]).toMatchObject({label:'Category 1',amountVnd:'360000'});
 expect(grouped.stats).toContainEqual({label:'Giá trị trả (VND)',value:'-90000'});
});
it('AC-RGOODS-014/015/016/017/020/041: independent top rankings, signed quantities, stable ties, complete unpaginated totals and unknown money',()=>{
 const rows=Array.from({length:25},(_,n)=>make({productId:`sku-${n}`,sku:String(n).padStart(2,'0'),groupId:null,quantity:String(n+1),quantityBase:String(n+1),amount:String(100-n)}));
 rows.push(make({productId:'negative',sku:'NEG',quantity:'50',amount:'75',returned:true}),make({productId:'unknown',sku:'UNK',amount:null}));
 const report=projectGoodsSales(rows,'SKU');expect(report.rows).toHaveLength(27);expect(report.rows[0]?.code).toBe('00');expect(report.quantityTop).toHaveLength(10);expect(report.quantityTop[0]?.quantity).toBe('25');expect(report.rows.find(r=>r.code==='NEG')?.amountVnd).toBe('-75');expect(report.rows.at(-1)?.amountVnd).toBeNull();expect(report.stats).toContainEqual({label:'Doanh thu (VND)',value:'N/A'});
 expect(projectGoodsSales(rows.slice(0,3),'SKU').quantityTop).toHaveLength(3);
 expect(projectGoodsSales([], 'SKU').rows).toEqual([]);
});

it('171.7: three goods rows produce two independent unpadded signed rankings and stable ties',()=>{
 const facts=[
  make({productId:'b',sku:'B',quantity:'2',quantityBase:'2',amount:'100'}),
  make({productId:'a',sku:'A',quantity:'3',quantityBase:'3',amount:'100'}),
  make({productId:'c',sku:'C',quantity:'5',quantityBase:'5',amount:'50',returned:true})
 ];
 const report=projectGoodsSales(facts,'SKU');
 const again=projectGoodsSales([...facts].reverse(),'SKU');
 expect(report.rows).toEqual(again.rows);
 expect(report.rows.map(x=>[x.code,x.amountVnd])).toEqual([['A','100'],['B','100'],['C','-50']]);
 expect(report.quantityTop.map(x=>x.quantity)).toEqual(['3','2','-5']);
 const snapshot=new ReportSnapshots().create({id:'a',role:'ADMIN'},{report:'GOODS_SALES',from:'2026-12-23',to:'2026-12-23'},report.rows,new Date('2026-12-23T01:00:00Z'),report);
 expect(reportPage(snapshot,{page:1}).top10?.map(x=>x.amountVnd)).toEqual(['100','100','-50']);
 expect(reportPage(snapshot,{page:1}).top10).toHaveLength(3);
 expect(reportPage(snapshot,{page:1}).totalVnd).toBe('150');
});
