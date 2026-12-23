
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
export const reportInput=z.strictObject({report:z.enum(['ENGINE_SAMPLE','DAILY_SALES','DAILY_GOODS','DAILY_CASH','SALES_TIME','SALES_GROSS_PROFIT','SALES_RETURNS','GOODS_SALES']),from:date,to:date,
  customerId:z.uuid().optional(),sellerId:z.uuid().optional(),creatorId:z.uuid().optional(),sellerIds:z.array(z.uuid()).min(1).max(50).optional(),creatorIds:z.array(z.uuid()).min(1).max(50).optional(),saleMethod:z.enum(['POS','DELIVERY']).optional(),paymentMethod:z.enum(['CASH','BANK']).optional(),categoryIds:z.array(z.uuid()).min(1).max(50).optional(),groupBy:z.enum(['SKU','PRODUCT','GROUP']).optional(),
  sku:z.string().trim().min(1).max(100).optional(),fromTime:minute.optional(),untilTime:z.union([minute,z.literal('24:00')]).optional()}).superRefine((v,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  if(v.sku!==undefined&&!['DAILY_GOODS','GOODS_SALES'].includes(v.report))fail('Lọc SKU chỉ dùng cho Hàng hóa.');
  const saleFilters=v.customerId||v.sellerId||v.sellerIds||v.saleMethod;
  const peopleFilters=saleFilters||v.creatorId||v.creatorIds;
  if((v.sellerId&&v.sellerIds)||(v.creatorId&&v.creatorIds))fail('Choose one ID filter form.');
  if((v.categoryIds||v.groupBy)&&v.report!=='GOODS_SALES')fail('Category/group filters are only supported for goods sales.');
  if((peopleFilters||v.paymentMethod)&&['ENGINE_SAMPLE','GOODS_SALES'].includes(v.report))fail('Unsupported report filter.');
  if(saleFilters&&v.report==='DAILY_CASH')fail('Cash report uses creator and fund filters only.');
  if(v.paymentMethod&&v.report.startsWith('SALES_'))fail('Payment filter is not supported for Sales reports.');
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
  if(report==='ENGINE_SAMPLE'||report.startsWith('SALES_')||report==='GOODS_SALES')requireAdmin(actor);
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
