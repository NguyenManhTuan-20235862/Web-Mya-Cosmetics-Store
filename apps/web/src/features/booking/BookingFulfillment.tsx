import {useState} from 'react';
import {formatVnd} from '../cashbook/cashbook-request.js';
export type FulfillmentLine={id?:string;productId:string;sku:string;name:string;unitId:string;unit:string;unitFactor?:number;quantity:number;quantityBase:number;unitPriceVnd:string;netVnd?:string;note?:string|null};
const rowKey=(r:FulfillmentLine,i:number)=>r.id??r.productId+'-'+i;
export const prorate=(l:FulfillmentLine,qty:number)=>{const value=BigInt(l.netVnd??String(BigInt(l.unitPriceVnd)*BigInt(l.quantity))),d=BigInt(l.quantity);return (2n*value*BigInt(qty)+d)/(2n*d);};
export function useBookingFulfillment(lines:readonly FulfillmentLine[],fixed=false){
 const [partialMode,setPartialMode]=useState(false),[inputs,setInputs]=useState(()=>Object.fromEntries(lines.map((r,i)=>[rowKey(r,i),String(r.quantity)]))),[reason,setReason]=useState('');
 const selected=lines.map((line,i)=>({line,key:rowKey(line,i),quantity:partialMode?Number(inputs[rowKey(line,i)]):line.quantity,valid:!partialMode||(/^\d+$/u.test(inputs[rowKey(line,i)]??'')&&Number(inputs[rowKey(line,i)])<=line.quantity)}));
 const partial=partialMode&&selected.some(r=>r.quantity!==r.line.quantity);
 const valid=selected.every(r=>r.valid)&&selected.some(r=>r.quantity>0)&&(!partial||!!reason.trim()&&selected.every(r=>!!r.line.id));
 const goods=selected.every(r=>r.valid)?selected.reduce((n,r)=>n+prorate(r.line,r.quantity),0n):0n;
 const fields=(disabled:boolean)=>!fixed&&lines.every(l=>!!l.id)?<fieldset disabled={disabled} className="work-form"><legend>Giao hàng theo phiếu đặt</legend>
  <label className="work-choice"><input type="checkbox" checked={partialMode} onChange={e=>{setPartialMode(e.target.checked);setReason('');}}/> Giao thiếu và kết thúc phần còn lại</label>
  {partialMode&&<><div className="work-inset" role="region" aria-label="Số lượng giao thực tế" tabIndex={0}><table className="work-table"><thead><tr><th scope="col">Dòng hàng</th><th scope="col">Đã đặt</th><th scope="col">Giao</th><th scope="col">Giá trị</th></tr></thead><tbody>{selected.map((r,i)=><tr key={r.key}><td>{r.line.sku} · {r.line.unit} · Dòng {i+1}</td><td>{r.line.quantity}</td><td><input className="work-cell-input" type="number" min={0} max={r.line.quantity} value={inputs[r.key]} aria-label={'Số lượng giao '+r.line.sku+' dòng '+(i+1)} onChange={e=>setInputs(v=>({...v,[r.key]:e.target.value}))}/></td><td>{r.valid?formatVnd(String(prorate(r.line,r.quantity))):'—'}</td></tr>)}</tbody></table></div>
   {partial&&<label className="field">Lý do kết thúc phần chưa giao<textarea value={reason} required maxLength={500} onChange={e=>setReason(e.target.value)}/></label>}
   <p className="work-hint">Phần chưa giao kết thúc, không lập hóa đơn thứ hai. Hủy hóa đơn trước khi xuất kho sẽ mở lại lượng đặt ban đầu.</p></>}
 </fieldset>:null;
 return {selected:selected.filter(r=>r.valid&&r.quantity>0),partial,valid,goods,reason,fields};
}
