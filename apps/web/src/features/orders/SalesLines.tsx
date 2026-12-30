import {formatVnd} from '../cashbook/cashbook-request.js';
import {ProductSourceLink} from './document-links.js';

type Line={id:string;productId?:string|null|undefined;currentSku?:string|null|undefined;sku:string;name:string;unitName:string;quantity:number;unitPriceVnd:string;originalUnitPriceVnd?:string|null|undefined;netVnd?:string|undefined;note?:string|null|undefined;active?:boolean|undefined};

/** Bảng dòng hàng đã lưu trong hóa đơn hoặc phiếu trả. */
export function SalesLines({lines,showStopped=false,discounts=false,canViewProducts=false,includeInactive=false}:{lines:Line[];/** Thêm cột phần giảm của từng dòng, gồm cả phần giảm toàn hóa đơn được chia về dòng. */discounts?:boolean;showStopped?:boolean;canViewProducts?:boolean;includeInactive?:boolean}) {
  const net=lines.some(l=>l.netVnd!==undefined);
  const off=(l:Line)=>l.netVnd===undefined?null:BigInt(l.unitPriceVnd)*BigInt(l.quantity)-BigInt(l.netVnd);
  return <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng"><table className="work-table" data-cards="">
    <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Số lượng</th>
      <th scope="col" className="numeric">Đơn giá</th>{net&&discounts&&<th scope="col" className="numeric">Giảm giá</th>}{net&&<th scope="col" className="numeric">Thành tiền</th>}</tr></thead>
    <tbody>{lines.map(l=><tr key={l.id}><td className="work-code" data-label="Mã hàng"><ProductSourceLink id={l.productId} currentSku={l.currentSku} sku={l.sku} allowed={canViewProducts} includeInactive={includeInactive}/></td><td className="work-text work-lead">{l.name}{showStopped&&l.active===false&&<small> · Ngừng kinh doanh</small>}{l.note&&<span className="work-hint sales-line-note">Ghi chú: {l.note}</span>}</td><td data-label="Đơn vị">{l.unitName}</td>
      <td className="numeric" data-label="Số lượng">{l.quantity}</td><td className="numeric" data-label="Đơn giá">{formatVnd(l.unitPriceVnd)}{l.originalUnitPriceVnd!=null&&<small className="work-hint">Giá bảng: {formatVnd(l.originalUnitPriceVnd)}</small>}</td>
      {net&&discounts&&<td className="numeric" data-label="Giảm giá">{off(l)===null?'—':formatVnd(String(off(l)))}</td>}
      {net&&<td className="numeric" data-label="Thành tiền"><strong>{l.netVnd===undefined?'—':formatVnd(l.netVnd)}</strong></td>}</tr>)}</tbody>
  </table></div>;
}
