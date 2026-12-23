import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import type {Detail} from './Shipments.js';
type Input=paths['/api/v1/shipments/{id}/return']['post']['requestBody']['content']['application/json'];
export function ShipmentReturn({shipment:s}:{shipment:Detail}) {
  const [lines,edit]=useState(()=>s.lines.map(l=>({id:l.id,good:'',reason:''})));
  const [confirmed,confirm]=useState(false),[pending,wait]=useState(false),[message,show]=useState('');
  const [attempt,retry]=useState<Input>();
  const busy=useRef(false),cache=useQueryClient();
  const valid=confirmed&&lines.every((l,i)=>/^\d{1,10}$/u.test(l.good)&&Number(l.good)<=s.lines[i]!.quantity&&
    (Number(l.good)===s.lines[i]!.quantity||!!l.reason.trim()));
  if(s.state!=='RETURNING')return null;
  function change(i:number,field:'good'|'reason',value:string) {
    edit(lines.map((l,j)=>j===i?{...l,[field]:value}:l));confirm(false);
  }
  async function submit() {
    if(busy.current||(!attempt&&!valid))return;
    const body:Input=attempt??{requestId:crypto.randomUUID(),expectedVersion:s.version,confirmed:true,
      lines:lines.map((l,i)=>({id:l.id,good:Number(l.good),...(Number(l.good)<s.lines[i]!.quantity&&{reason:l.reason})}))};
    busy.current=true;wait(true);show('');retry(body);
    try{
      const r=await api.POST('/api/v1/shipments/{id}/return',{params:{path:{id:s.id}},body});
      if(!r.data) {
        if(r.response.status>=400&&r.response.status<500&&r.error?.code!=='DELIVERY_REPLAY_MISMATCH'&&(!attempt||r.response.status===409||r.response.status===422)) {
          retry(undefined);confirm(false);
        }
        show(r.error?.detail??'Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');
        return;
      }
      await Promise.all([cache.invalidateQueries({queryKey:['shipment',s.id]}),cache.invalidateQueries({queryKey:['shipments']}),
        cache.invalidateQueries({queryKey:['delivery-overview']})]);
    }catch{show('Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');}
    finally{busy.current=false;wait(false);}
  }
  return <section className="work-section delivery-step work-form" aria-label="Xác nhận chuyển hoàn"><h3>Xác nhận thực nhận hàng chuyển hoàn</h3>
    <p className="work-hint">Chỉ nhập lượng còn bán được theo đúng đơn vị trên phiếu. Nhập 0 nếu không có hàng tốt. Không tự hoàn tiền.</p>
    <fieldset disabled={pending||!!attempt}><legend>Thực nhận từng dòng</legend>
      <div className="work-inset" tabIndex={0} role="region" aria-label="Hàng chuyển hoàn"><table className="work-table">
        <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đã xuất</th><th scope="col" className="numeric">Nhận tốt</th><th scope="col">Lý do thiếu/hỏng</th></tr></thead>
        <tbody>{s.lines.map((r,i)=><tr key={r.id}><td className="work-code">{r.sku}</td><td className="work-text">{r.name}</td><td>{r.quantity} {r.unitName}</td>
          <td className="numeric"><input className="work-cell-input" aria-label={'Nhận tốt '+r.sku} value={lines[i]!.good} inputMode="numeric" maxLength={10}
            onChange={e=>change(i,'good',e.target.value)}/></td>
          <td><input className="work-cell-input delivery-reason" aria-label={'Lý do thiếu/hỏng '+r.sku} value={lines[i]!.reason} maxLength={300}
            onChange={e=>change(i,'reason',e.target.value)}/></td></tr>)}</tbody>
      </table></div>
      <label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận đã thực nhận hàng</label>
    </fieldset>
    <button className="button" type="button" disabled={pending||(!attempt&&!valid)} onClick={()=>void submit()}>
      {attempt?'Kiểm tra lại chuyển hoàn':'Ghi nhận chuyển hoàn'}</button>
    {message&&<p role="alert">{message}</p>}
  </section>;
}
