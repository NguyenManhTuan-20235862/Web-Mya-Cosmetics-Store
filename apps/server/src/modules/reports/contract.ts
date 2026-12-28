
import {z} from 'zod';
import {hasPermission,requireAdmin,requirePermissions,type Access} from '../identity/permissions.js';
import {Problem} from '../../platform/problem.js';

export const reportMaxRows=50_000;
export const reportPageSize=20;
export const reportTtlMs=10*60_000;
export const reportMaxBytes=8*1024*1024;
const day=86_400_000;
const minute=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u);
const date=z.iso.date().refine(v=>v>='2000-01-01'&&v<='2099-12-31');
const midnight=(s:string)=>new Date(s+'T00:00:00+07:00').getTime();
export const stage173Modes = ['BOOKING_GOODS', 'CUSTOMER_SALES', 'CUSTOMER_PROFIT', 'CUSTOMER_DEBT', 'CUSTOMER_GOODS', 'SUPPLIER_PURCHASES', 'SUPPLIER_DEBT', 'SUPPLIER_GOODS', 'EMPLOYEE_SALES', 'EMPLOYEE_PROFIT', 'EMPLOYEE_GOODS'] as const;
export const stage175Modes=['SALES_DISCOUNTS','SALES_EMPLOYEES','GOODS_PROFIT','GOODS_STOCK_VALUE','GOODS_STOCK_MOVEMENT','GOODS_STOCK_DETAIL'] as const;
export const isStage175Report=(report:unknown):report is typeof stage175Modes[number]=>stage175Modes.some(mode=>mode===report);
export const isInventoryReport=(report:unknown)=>report==='GOODS_STOCK_VALUE'||report==='GOODS_STOCK_MOVEMENT'||report==='GOODS_STOCK_DETAIL';
export const isStockQuantityReport=(report:unknown)=>report==='GOODS_STOCK_MOVEMENT'||report==='GOODS_STOCK_DETAIL';
export const isStage173Report=(report:unknown):report is typeof stage173Modes[number]=>stage173Modes.some(mode=>mode===report);
export const reportInput=z.strictObject({report:z.enum(['ENGINE_SAMPLE','DAILY_SALES','DAILY_GOODS','DAILY_CASH','SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES',...stage173Modes,...stage175Modes]),from:date,to:date,
  customerId:z.uuid().optional(),sellerId:z.uuid().optional(),creatorId:z.uuid().optional(),sellerIds:z.array(z.uuid()).min(1).max(50).optional(),creatorIds:z.array(z.uuid()).min(1).max(50).optional(),saleMethod:z.enum(['POS','DELIVERY']).optional(),paymentMethod:z.enum(['CASH','BANK']).optional(),categoryIds:z.array(z.uuid()).min(1).max(50).optional(),groupBy:z.enum(['SKU','PRODUCT','GROUP']).optional(),
  customerWalkIn:z.literal(true).optional(),supplierIds:z.array(z.uuid()).min(1).max(50).optional(),bookingStatuses:z.array(z.enum(['DRAFT','OPEN','COMPLETED','FINISHED'])).min(1).max(4).optional(),expectedFrom:date.optional(),expectedTo:date.optional(),sku:z.string().trim().min(1).max(100).optional(),fromTime:minute.optional(),untilTime:z.union([minute,z.literal('24:00')]).optional()}).superRefine((v,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  const booking=v.report==='BOOKING_GOODS',customer=v.report.startsWith('CUSTOMER_'),employee=v.report.startsWith('EMPLOYEE_')||v.report==='SALES_EMPLOYEES',supplier=v.report.startsWith('SUPPLIER_');
  const goodsSale=v.report==='GOODS_SALES'||v.report==='GOODS_PROFIT';
  const inventory=isInventoryReport(v.report);
  const goods=goodsSale||inventory||booking||['CUSTOMER_GOODS','SUPPLIER_GOODS','EMPLOYEE_GOODS'].includes(v.report);
  if(v.sku!==undefined&&!goods&&v.report!=='DAILY_GOODS')fail('Lọc SKU chỉ dùng cho Hàng hóa.');
  const saleFilters=v.customerId||v.sellerId||v.sellerIds||v.saleMethod;
  const peopleFilters=saleFilters||v.creatorId||v.creatorIds;
  if((v.sellerId&&v.sellerIds)||(v.creatorId&&v.creatorIds))fail('Chỉ chọn một dạng lọc ID.');
  if((v.categoryIds&&!goods)||(v.groupBy&&!goodsSale))fail('Chỉ lọc nhóm ở báo cáo bán hàng theo hàng hóa.');
  if((peopleFilters||v.paymentMethod)&&(v.report==='ENGINE_SAMPLE'||goodsSale||inventory))fail('Bộ lọc không hỗ trợ cho báo cáo này.');
  if(saleFilters&&v.report==='DAILY_CASH')fail('Thu chi chỉ lọc người lập và loại quỹ.');
  if(v.customerWalkIn&&(!((booking||customer)&&v.report!=='CUSTOMER_DEBT')||v.customerId))fail('Khách lẻ chỉ chọn riêng trong báo cáo Đặt hàng và Khách hàng bán hàng.');
  if((v.supplierIds&&!supplier)||((v.bookingStatuses||v.expectedFrom||v.expectedTo)&&!booking))fail('Bộ lọc không hỗ trợ cho báo cáo này.');
  if(booking&&(v.expectedFrom!==undefined||v.expectedTo!==undefined)&&(v.expectedFrom===undefined||v.expectedTo===undefined||v.expectedFrom>v.expectedTo))fail('Chọn đủ khoảng ngày giao dự kiến hợp lệ.');
  if(isStage173Report(v.report)||v.report==='SALES_EMPLOYEES'){
    if(v.fromTime||v.untilTime||v.paymentMethod||v.creatorId||v.creatorIds||v.saleMethod)fail('Bộ lọc không hỗ trợ cho báo cáo này.');
    if((v.customerId&&!(booking||customer))||((v.sellerId||v.sellerIds)&&!(booking||employee)))fail('Bộ lọc không hỗ trợ cho báo cáo này.');
  }
  if(v.paymentMethod&&v.report.startsWith('SALES_'))fail('Báo cáo Bán hàng không hỗ trợ lọc thanh toán.');
  if(v.from>v.to||midnight(v.to)-midnight(v.from)>=31*day)fail('Chọn khoảng không quá 31 ngày, ngày đầu không sau ngày cuối.');
  if(v.fromTime!==undefined||v.untilTime!==undefined){
    if(v.from!==v.to||v.fromTime===undefined||v.untilTime===undefined||v.fromTime>=v.untilTime)
      fail('Lọc giờ chỉ hỗ trợ một ngày và giờ kết thúc phải sau giờ bắt đầu.');
  }
});
export type ReportInput=z.infer<typeof reportInput>;
export const pageInput=z.strictObject({page:z.coerce.number().int().min(1).max(2500).default(1),find:z.string().trim().max(80).optional()});
export const exportInput=z.strictObject({format:z.enum(['xlsx','csv','pdf','print']),orientation:z.enum(['portrait','landscape']).default('portrait')});
export type ReportActor=Access & {id:string};
export function requireReportSample(actor:ReportActor) {
  requireAdmin(actor);
  return JSON.stringify([actor.id,actor.role,[...new Set(actor.permissions??[])].sort()]);
}
export function reportScope(actor:ReportActor,report:ReportInput['report']) {
  if(report==='ENGINE_SAMPLE'||report.startsWith('SALES_')||report.startsWith('GOODS_')||isStage173Report(report))requireAdmin(actor);
  else requirePermissions(actor,'report.daily.view');
  if(report==='DAILY_CASH')requirePermissions(actor,'report.daily.money','report.daily.cash');
  return {
    owner:hasPermission(actor,'report.daily.view.others')?null:actor.id,
    money:hasPermission(actor,'report.daily.money'),
    access:JSON.stringify([actor.id,actor.role,[...new Set(actor.permissions??[])].sort()]),
  };
}
export function reportWindow(input:ReportInput,asOf:Date) {
  const start=midnight(input.from);
  const minutes=(clock:string)=>Number(clock.slice(0,2))*60+Number(clock.slice(3));
  const lower=new Date(start+(input.fromTime?minutes(input.fromTime)*60_000:0));
  const end=input.untilTime?start+minutes(input.untilTime)*60_000:midnight(input.to)+day;
  if(lower.getTime()>asOf.getTime())throw new Problem(422,'REPORT_FUTURE','Thời điểm bắt đầu chưa đến.');
  return {lower,upper:new Date(Math.min(end,asOf.getTime()))};
}
