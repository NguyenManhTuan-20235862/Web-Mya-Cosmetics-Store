import type {ReturnSource} from './PosReturn.js';

/** Đường dẫn lập phiếu trả: ở trang Bán hàng, hoặc ngay trang Trả hàng khi tài khoản không có quyền bán. `pick` là mở hộp chọn hóa đơn. */
export function returnLink(canSell:boolean,target:ReturnSource|'pick'|'quick') {
  const query=new URLSearchParams(typeof target==='string'?{return:target}:{return:target.id,kind:target.kind,...(target.copyId&&{from:target.copyId})});
  return (canSell?'/orders/pos?':'/orders/sales-returns?')+query.toString();
}
export function returnTarget(query:URLSearchParams):ReturnSource|'pick'|'quick'|undefined {
  const id=query.get('return'),copyId=query.get('from');
  if(!id)return undefined;
  return id==='pick'||id==='quick'?id:{id,kind:query.get('kind')==='DELIVERY'?'DELIVERY':'POS',...(copyId&&{copyId})};
}
export function dropReturnTarget(query:URLSearchParams) {
  for(const key of ['return','kind','from'])query.delete(key);
  return query;
}
