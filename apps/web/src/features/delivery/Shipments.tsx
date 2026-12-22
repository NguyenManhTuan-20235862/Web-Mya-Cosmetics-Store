import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import {Link,useSearchParams} from 'react-router';
import {ShipmentReturn} from './ShipmentReturn.js';
import {ShipmentActions} from './ShipmentActions.js';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';

export const shipmentsPath='/orders/shipments';
export type Detail=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json'];
type State=Detail['state'];
export const labels:Record<State,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',
  PICKED_UP:'Đã lấy hàng',IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',
  RETURN_PENDING:'Chờ chuyển hoàn',RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',
  RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
export function Shipments() {
  const [params]=useSearchParams();
  const selected=params.get('state') as State|null;
  const [q,search]=useState(''),[state,filter]=useState<State|''>(selected&&Object.hasOwn(labels,selected)?selected:''),
    [from,setFrom]=useState(params.get('from')??''),[to,setTo]=useState(params.get('to')??'');
  const [page,setPage]=useState(1),[pageSize,size]=useState<10|20|50|100>(20),[id,open]=useState<string>();
  function go(n:number){setPage(n);open(undefined);}
  const list=useQuery({queryKey:['shipments',q,state,from,to,page,pageSize],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments',{signal,params:{query:{q,...(state&&{state}),...(from&&{from}),...(to&&{to}),page,pageSize}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn.');
    return r.data;
  }});
  const detail=useQuery({queryKey:['shipment',id],enabled:!!id,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipments/{id}',{signal,params:{path:{id:id!}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được chi tiết.');
    return r.data;
  }});
  return <section className="card"><h1>Vận đơn</h1><p><Link to="/orders/pos?mode=delivery">Bán giao hàng</Link>{' · '}<Link to="/settings/delivery">Thiết lập Giao hàng</Link>{' · '}<Link to="/orders/delivery">Quản lý giao hàng</Link>{' · '}<Link to="/orders/delivery/cod">Xác nhận COD</Link></p><p>Dữ liệu môi trường thử.</p>
    <div className="form-fields">
      <label className="field">Mã vận đơn / hóa đơn<input value={q} maxLength={100} onChange={e=>{search(e.target.value);go(1);}}/></label>
      <label className="field">Trạng thái<select value={state} onChange={e=>{filter(e.target.value as State|'');go(1);}}>
        <option value="">Tất cả</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="field">Từ ngày<input type="date" value={from} onChange={e=>{setFrom(e.target.value);go(1);}}/></label>
      <label className="field">Đến ngày<input type="date" value={to} onChange={e=>{setTo(e.target.value);go(1);}}/></label>
      <label className="field">Dòng mỗi trang<select value={pageSize} onChange={e=>{size(Number(e.target.value) as typeof pageSize);go(1);}}>
        {[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
    </div>
    {list.isPending&&<p role="status">Đang tải vận đơn…</p>}{list.error&&<p role="alert">{list.error.message}</p>}
    {list.data&&!list.error&&<><p>{list.data.total?list.data.total+' vận đơn.':'Không có vận đơn khớp bộ lọc.'}</p>
      <div style={{overflowX:'auto'}}><table><thead><tr><th scope="col">Mã vận đơn</th><th scope="col">Hóa đơn</th>
        <th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th></tr></thead><tbody>{list.data.items.map(r=><tr key={r.id}>
          <td><button className="button secondary" type="button" aria-expanded={id===r.id} onClick={()=>open(id===r.id?undefined:r.id)}>{r.code}</button></td>
          <td>{r.invoiceCode}</td><td>{labels[r.state]}</td><td>{clock.format(new Date(r.createdAt))}</td>
        </tr>)}</tbody></table></div>
      <button className="button secondary" disabled={page===1} onClick={()=>go(page-1)}>Trang trước</button>{' '}
      <button className="button secondary" disabled={page*pageSize>=list.data.total} onClick={()=>go(page+1)}>Trang sau</button>
    </>}
    {id&&<section aria-label="Chi tiết vận đơn">{detail.isPending&&<p role="status">Đang tải chi tiết…</p>}
      {detail.error&&<p role="alert">{detail.error.message}</p>}
      {detail.data&&!detail.error&&<ShipmentDetail shipment={detail.data}/>}
    </section>}
  </section>;
}
function ShipmentDetail({shipment:s}:{shipment:Detail}) {
  return <><h2>{s.code} · {labels[s.state]}</h2><p>Hóa đơn {s.invoiceCode} · {s.customerName}</p>
    <PrintSnapshotLinks kind="SHIPMENT" id={s.id} revision={s.version} label="Bản in vận đơn" />
    <PrintSnapshotLinks kind="DELIVERY_INVOICE" id={s.invoiceId} formats={['A4','K80']} revision={s.version} label="Bản in hóa đơn giao hàng" />
    <p>Người nhận: {s.recipient} · {s.phone} · {s.address}</p>
    {s.expectedAt&&<p>Dự kiến giao: {clock.format(new Date(s.expectedAt))}</p>}
    <p>Phí giao hàng {formatVnd(s.shippingVnd)} · COD dự kiến {formatVnd(s.codVnd)}</p>
    <p>COD đã xác nhận {formatVnd(s.codReceivedVnd)} · {s.state==='RETURNED'?'Phần COD chưa điều chỉnh':'Còn phải thu theo vận đơn'} {formatVnd(s.codRemainingVnd)}</p>
    <ul>{s.lines.map(l=><li key={l.id}>{l.sku} · {l.name} · {l.quantity} {l.unitName}</li>)}</ul>
    <ShipmentReturn key={s.id+':return:'+s.version} shipment={s}/>
    {!!s.returnItems.length&&<><h3>Thực nhận chuyển hoàn</h3><ul>{s.returnItems.map(r=><li key={r.lineId}>
      {s.lines.find(l=>l.id===r.lineId)?.sku} · Nhận tốt {r.good}{r.gap?' · Chênh lệch '+r.gap+': '+r.reason:''}
    </li>)}</ul></>}
    <ShipmentActions key={s.id+':'+s.version} shipment={s}/>
    <h3>Lịch sử</h3><ol>{s.events.map(e=><li key={e.at+e.toState}>{clock.format(new Date(e.at))} · {labels[e.toState]}{e.reason?' · '+e.reason:''}</li>)}</ol>
  </>;
}
