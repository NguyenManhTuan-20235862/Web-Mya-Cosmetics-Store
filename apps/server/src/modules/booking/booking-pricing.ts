import {Problem} from '../../platform/problem.js';
import {priceSalesDocument,type SalesPricingSnapshot} from '../../platform/sales-pricing.js';
export type BookingSourceLine={bookingLineId:string;productId:string;quantity:number;unitPriceVnd:string;netVnd?:string|null};
export function bookingPricingLine(pricing:SalesPricingSnapshot|null|undefined,line:BookingSourceLine){
  if(!pricing)return undefined;
  const exact=pricing.lines.find(l=>l.lineId===line.bookingLineId);
  const legacy=pricing.lines.filter(l=>l.lineId===line.productId);
  return exact??(legacy.length===1?legacy[0]:undefined);
}
const halfUp=(n:bigint,d:bigint)=>(2n*n+d)/(2n*d);
const problem=()=>new Problem(409,'BOOKING_PRICING_UNVERIFIED','Không xác minh được giá và giảm giá nguồn phiếu đặt.');
/** Approved DEC: source line values stay immutable; partial fulfillment prorates
 * captured merchandise and final net independently, then derives the two
 * discount components, so the full quantity restores the exact source values. */
export function captureBookingPricing(lines:readonly {source:BookingSourceLine;pricing:SalesPricingSnapshot|null|undefined;lineId:string;quantity:number}[]):SalesPricingSnapshot{
  if(!lines.length||lines.length>100)throw problem();
  const seen=new Set<string>();let gross=0n,lineDiscount=0n,merchandise=0n,allocated=0n,net=0n;
  const captured=lines.map(({source,pricing,lineId,quantity},index)=>{
    if(seen.has(lineId)||!Number.isInteger(quantity)||quantity<1||quantity>source.quantity)throw problem();seen.add(lineId);
    const original=bookingPricingLine(pricing,source);
    const sourceGross=BigInt(source.quantity)*BigInt(source.unitPriceVnd);
    if(pricing&&!original)throw problem();
    const sourceMerch=original?BigInt(original.merchandiseVnd):sourceGross,sourceNet=original?BigInt(original.netVnd):sourceGross;
    if(original&&(original.quantity!==source.quantity||original.unitPriceVnd!==source.unitPriceVnd||BigInt(original.grossVnd)!==sourceGross||BigInt(original.lineDiscountVnd)!==sourceGross-sourceMerch||BigInt(original.allocatedDiscountVnd)!==sourceMerch-sourceNet))throw problem();
    if(source.netVnd!=null&&source.netVnd!==String(sourceNet)||sourceNet<0n||sourceMerch<sourceNet||sourceGross<sourceMerch)throw problem();
    const q=BigInt(quantity),d=BigInt(source.quantity),g=BigInt(source.unitPriceVnd)*q,m=halfUp(sourceMerch*q,d),n=halfUp(sourceNet*q,d),ld=g-m,ad=m-n;
    gross+=g;lineDiscount+=ld;merchandise+=m;allocated+=ad;net+=n;
    return {position:index+1,lineId,quantity,unitPriceVnd:source.unitPriceVnd,grossVnd:String(g),discount:original&&quantity===source.quantity?original.discount:{kind:'AMOUNT' as const,value:String(ld)},lineDiscountVnd:String(ld),merchandiseVnd:String(m),allocatedDiscountVnd:String(ad),netVnd:String(n)};
  });
  if(gross>999_999_999_999_999_999n)throw problem();
  return {version:1,allocationMode:'CAPTURED',grossVnd:String(gross),lineDiscountVnd:String(lineDiscount),merchandiseVnd:String(merchandise),documentDiscount:{kind:'AMOUNT',value:String(allocated)},documentDiscountVnd:String(allocated),payableVnd:String(net),lines:captured};
}
/** Retain regular kernel semantics for full, unmerged bookings; only approved
 * shortened/merged source needs preserved per-line allocated values. */
export function convertBookingPricing(lines:readonly {source:BookingSourceLine;lineId:string;quantity:number}[],pricing:SalesPricingSnapshot|null|undefined,partial:boolean){
  if(partial||pricing?.allocationMode==='CAPTURED')return captureBookingPricing(lines.map(l=>({...l,pricing})));
  const result=priceSalesDocument(lines.map(l=>({lineId:l.lineId,quantity:l.quantity,unitPriceVnd:l.source.unitPriceVnd,discount:bookingPricingLine(pricing,l.source)?.discount})),pricing?.documentDiscount);
  if(pricing&&pricing.payableVnd!==result.payableVnd)throw problem();
  for(const [index,l] of lines.entries())if(l.source.netVnd!=null&&l.source.netVnd!==result.lines[index]!.netVnd)throw problem();
  return result;
}
