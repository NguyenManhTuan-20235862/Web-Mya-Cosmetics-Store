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
  return <section aria-label="Xác nhận chuyển hoàn"><h3>Xác nhận thực nhận hàng chuyển hoàn</h3>
    <p>Chỉ nhập lượng còn bán được theo đúng đơn vị trên phiếu. Nhập 0 nếu không có hàng tốt. Không tự hoàn tiền.</p>
    <fieldset disabled={pending||!!attempt}><legend>Thực nhận từng dòng</legend>
      {s.lines.map((r,i)=><div key={r.id}><p>{r.sku} · {r.name} · Đã xuất {r.quantity} {r.unitName}</p>
        <label className="field">Nhận tốt {r.sku}<input value={lines[i]!.good} inputMode="numeric" maxLength={10}
          onChange={e=>change(i,'good',e.target.value)}/></label>
        <label className="field">Lý do thiếu/hỏng {r.sku}<input value={lines[i]!.reason} maxLength={300}
          onChange={e=>change(i,'reason',e.target.value)}/></label></div>)}
      <label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận đã thực nhận hàng</label>
    </fieldset>
    <button className="button" type="button" disabled={pending||(!attempt&&!valid)} onClick={()=>void submit()}>
      {attempt?'Kiểm tra lại chuyển hoàn':'Ghi nhận chuyển hoàn'}</button>
    {message&&<p role="alert">{message}</p>}
  </section>;
}
