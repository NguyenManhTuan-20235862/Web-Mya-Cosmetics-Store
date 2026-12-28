import * as Dialog from '@radix-ui/react-dialog';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import type {PosLine} from './PosPriceComparison.js';
const count=new Intl.NumberFormat('vi-VN');
export function PosStockDialog({line,warehouseId,close,restoreFocus}:{line:PosLine;warehouseId:string;close:()=>void;restoreFocus:()=>void}){
  const stock=useQuery({queryKey:['pos-stock-preview',warehouseId,line.productId],retry:false,staleTime:0,gcTime:0,queryFn:async ({signal})=>{
    const r=await api.GET('/api/v1/pos/items',{signal,params:{query:{warehouseId,productId:[line.productId],page:1,pageSize:1}}});
    const item=r.data?.items.find(i=>i.productId===line.productId);
    if(!item)throw new Error(r.error?.detail??'Không tải được tồn kho hiện tại.');
    return item;
  }});
  return <Dialog.Root open onOpenChange={open=>{if(!open)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content className="dialog-content" onCloseAutoFocus={e=>{e.preventDefault();restoreFocus();}}>
      <Dialog.Title>Tồn kho</Dialog.Title><Dialog.Description>{line.sku} · {line.name}. Số lượng theo đơn vị cơ bản.</Dialog.Description>
      {stock.isFetching&&<p role="status">Đang tải tồn kho…</p>}
      {stock.error&&<p role="alert">{stock.error.message} <button type="button" className="text-link" onClick={()=>void stock.refetch()}>Thử lại</button></p>}
      {!stock.isFetching&&!stock.error&&stock.data&&<dl className="work-strip pos-stock">
        <div><dt>Tồn hiện tại</dt><dd>{count.format(stock.data.onHand)}</dd></div>
        <div><dt>Khách đặt</dt><dd>{stock.data.bookedQuantity==null?'Chưa có dữ liệu':count.format(BigInt(stock.data.bookedQuantity))}</dd></div>
        <div><dt>Có thể bán</dt><dd>{count.format(stock.data.onHand)}</dd></div>
      </dl>}
      <p className="work-hint">Khách đặt chỉ để tham khảo, không trừ khỏi tồn có thể bán.</p>
      <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close></div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
