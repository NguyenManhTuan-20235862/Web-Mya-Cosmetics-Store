import {formatVnd} from '../cashbook/cashbook-request.js';

type Line={id:string;sku:string;name:string;unitName:string;quantity:number;unitPriceVnd:string;netVnd?:string|undefined;note?:string|null|undefined;active?:boolean|undefined};

/** Bảng dòng hàng đã lưu trong hóa đơn hoặc phiếu trả. */
export function SalesLines({lines,showStopped=false}:{lines:Line[];showStopped?:boolean}) {
  const net=lines.some(l=>l.netVnd!==undefined);
  return <div className="work-inset" tabIndex={0} role="region" aria-label="Dòng hàng"><table className="work-table">
    <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Số lượng</th>
      <th scope="col" className="numeric">Đơn giá</th>{net&&<th scope="col" className="numeric">Thành tiền</th>}</tr></thead>
    <tbody>{lines.map(l=><tr key={l.id}><td className="work-code">{l.sku}</td><td className="work-text">{l.name}{showStopped&&l.active===false&&<small> · Ngừng kinh doanh</small>}{l.note&&<span className="work-hint sales-line-note">Ghi chú: {l.note}</span>}</td><td>{l.unitName}</td>
      <td className="numeric">{l.quantity}</td><td className="numeric">{formatVnd(l.unitPriceVnd)}</td>
      {net&&<td className="numeric">{l.netVnd===undefined?'—':formatVnd(l.netVnd)}</td>}</tr>)}</tbody>
  </table></div>;
}
