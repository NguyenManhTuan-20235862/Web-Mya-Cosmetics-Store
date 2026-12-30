import * as Dialog from '@radix-ui/react-dialog';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {discountTotals,noDiscount,type DiscountRule} from './SalesDiscountControl.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
type Item=paths['/api/v1/pos/items']['get']['responses'][200]['content']['application/json']['items'][number];
export type PosLine=Item&{clientLineId:string;quantity:number;discount?:DiscountRule;note?:string;open?:boolean;overrideUnitPriceVnd?:string|undefined;separate?:boolean};
export function effectivePrice(line:PosLine):string|null {
  const price=line.overrideUnitPriceVnd??line.unitPriceVnd;
  return price!==null&&/^(0|[1-9]\d{0,17})$/u.test(price)?price:null;
}
export const pricedLines=(lines:PosLine[])=>lines.map(line=>({...line,unitPriceVnd:effectivePrice(line)}));
const key=(l:Item)=>l.productId+'/'+l.unitId;
const amountTooLarge=(rule:DiscountRule|undefined,base:bigint)=>rule?.kind==='AMOUNT'&&/^(0|[1-9]\d{0,17})$/u.test(rule.value)&&BigInt(rule.value)>base;

async function lookupPrices(warehouseId:string,priceListId:string,lines:PosLine[],signal:AbortSignal) {
  const productId=[...new Set(lines.map(l=>l.productId))],needed=new Set(lines.map(key));
  const matches=new Map<string,Item>();
  let count=0;
  for(let page=1;needed.size>matches.size;page++){
    const r=await api.GET('/api/v1/pos/items',{signal,params:{query:{warehouseId,productId,page,pageSize:100,
      ...(priceListId&&{priceListId,requireListPrice:'1' as const})}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được giá mới.');
    for(const item of r.data.items)if(needed.has(key(item)))matches.set(key(item),item);
    count+=r.data.items.length;
    if(!r.data.items.length||count>=r.data.total)break;
  }
  return matches;
}

export function PosPriceComparison({warehouseId,priceListId,listName,lines,documentDiscount,close,confirm,restoreFocus}:{
  warehouseId:string;priceListId:string;listName:string;lines:PosLine[];documentDiscount:DiscountRule;
  close:()=>void;confirm:(lines:PosLine[],document:DiscountRule)=>void;restoreFocus:()=>void;
}) {
  const prices=useQuery({queryKey:['pos-price-change',warehouseId,priceListId,lines.map(key)],retry:false,staleTime:0,gcTime:0,
    queryFn:({signal})=>lookupPrices(warehouseId,priceListId,lines,signal)});
  const comparison=prices.data?lines.map(line=>{
    const item=prices.data.get(key(line)),missing=!item||item.unitPriceVnd===null,changedFactor=!!item&&item.factor!==line.factor;
    const newPrice=line.overrideUnitPriceVnd??item?.unitPriceVnd;
    const discountRemoved=!!newPrice&&/^\d+$/u.test(newPrice)&&amountTooLarge(line.discount,BigInt(newPrice)*BigInt(line.quantity));
    const next=missing||changedFactor?null:{...line,...item,...(discountRemoved&&{discount:noDiscount})};
    return {line,next,missing,changedFactor,discountRemoved};
  }):null;
  const nextLines=comparison?.flatMap(row=>row.next?[row.next]:[])??[];
  const old=discountTotals(pricedLines(lines),documentDiscount),merchandise=comparison&&nextLines.length===lines.length?discountTotals(pricedLines(nextLines),noDiscount):undefined;
  const docRemoved=!!merchandise&&amountTooLarge(documentDiscount,merchandise.net);
  const nextDocument=docRemoved?noDiscount:documentDiscount;
  const totals=merchandise&&discountTotals(pricedLines(nextLines),nextDocument);
  const invalid=comparison?.filter(row=>row.missing||row.changedFactor)??[];
  return <Dialog.Root open onOpenChange={open=>{if(!open)close();}}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content dialog-wide"
      onCloseAutoFocus={e=>{e.preventDefault();restoreFocus();}}>
      <Dialog.Title>So sánh bảng giá</Dialog.Title>
      <Dialog.Description>Đổi sang {listName}. Giữ số lượng, khách, người bán, ghi chú và giá đã sửa. Chỉ áp dụng sau khi bạn xác nhận.</Dialog.Description>
      {prices.isFetching&&<p role="status">Đang lấy giá của toàn bộ giỏ…</p>}
      {prices.error&&<p role="alert">{prices.error.message} <button type="button" className="text-link" onClick={()=>void prices.refetch()}>Thử lại</button></p>}
      {comparison&&<div className="work-inset pos-price-rows" role="region" tabIndex={0} aria-label="Giá cũ và giá mới"><table className="work-table" data-cards="">
        <thead><tr><th scope="col">Hàng</th><th scope="col" className="numeric">Đơn giá cũ</th><th scope="col" className="numeric">Đơn giá mới</th>
          <th scope="col" className="numeric">Thành tiền cũ</th><th scope="col" className="numeric">Thành tiền mới</th></tr></thead><tbody>
        {comparison.map(({line,next,discountRemoved,missing,changedFactor})=>{
          const oldLine=discountTotals(pricedLines([line]),noDiscount),newLine=next&&discountTotals(pricedLines([next]),noDiscount);
          return <tr key={line.clientLineId}>
            <td className="work-wide pos-price-name"><strong>{line.name}</strong><span className="work-hint">{line.sku} · {line.unitName} × {line.quantity}</span>
            {line.overrideUnitPriceVnd!==undefined&&next&&<p className="work-hint">Giữ giá đã sửa; giá bảng mới: {formatVnd(next.unitPriceVnd!)}.</p>}
            {discountRemoved&&<p className="work-hint" role="status">Bỏ giảm giá theo số tiền vì vượt thành tiền mới.</p>}
            {(missing||changedFactor)&&<p role="alert" className="pos-alert">{missing?'Chưa có giá tại bảng giá mới.':'Hệ số đơn vị đã thay đổi; chọn lại hàng trước khi đổi bảng giá.'}</p>}</td>
            <td className="numeric" data-label="Đơn giá cũ">{effectivePrice(line)===null?'—':formatVnd(effectivePrice(line)!)}</td>
            <td className="numeric" data-label="Đơn giá mới"><strong>{next&&effectivePrice(next)!==null?formatVnd(effectivePrice(next)!):'—'}</strong></td>
            <td className="numeric" data-label="Thành tiền cũ">{oldLine?formatVnd(String(oldLine.net)):'—'}</td>
            <td className="numeric" data-label="Thành tiền mới"><strong>{newLine?formatVnd(String(newLine.net)):'—'}</strong></td>
          </tr>;
        })}</tbody></table>
      </div>}
      {docRemoved&&<p role="status">Bỏ giảm giá toàn phiếu theo số tiền vì vượt tổng hàng mới.</p>}
      {comparison&&!invalid.length&&(!old||!totals)&&<p role="alert">Giảm giá hoặc tổng tiền không hợp lệ. Hãy sửa giỏ trước khi đổi bảng giá.</p>}
      {comparison&&<dl className="work-totals pos-price-totals"><div><dt>Tổng cũ</dt><dd>{old?formatVnd(String(old.net)):'—'}</dd></div>
        <div><dt>Tổng mới</dt><dd>{totals?formatVnd(String(totals.net)):'—'}</dd></div></dl>}
      <p className="work-hint">Nếu đã nhập tiền khách đưa, cần xác nhận lại số tiền trước khi ghi nhận.</p>
      <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
        <button type="button" className="button" disabled={!old||!totals||prices.isFetching||prices.isError||invalid.length>0} onClick={()=>confirm(nextLines,nextDocument)}>Xác nhận đổi bảng giá</button></div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
