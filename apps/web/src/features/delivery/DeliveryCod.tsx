import {useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
export const deliveryCodPath='/orders/delivery/cod';
type Route=paths['/api/v1/delivery/cod'];
type Input=Route['post']['requestBody']['content']['application/json'];
type Option=Route['get']['responses'][200]['content']['application/json']['shipments'][number];
type Entry={shipment:Option;net:string;fee:string};
const validMoney=(s:string)=>/^\d{1,18}$/u.test(s);
export function DeliveryCod() {
  const [term,search]=useState(''),[accountId,select]=useState(''),[reference,setReference]=useState('');
  const [entries,setEntries]=useState<Entry[]>([]),[confirm,agree]=useState(false),[pending,wait]=useState(false);
  const [attempt,retry]=useState<Input>(),[error,show]=useState(''),[message,tell]=useState('');
  const busy=useRef(false),cache=useQueryClient();
  const options=useQuery({queryKey:['delivery-cod',term],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/cod',{signal,params:{query:{q:term}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn.');
    return r.data;
  }});
  const locked=pending||!!attempt;
  const valid=confirm&&!!accountId&&!!reference.trim()&&entries.length>0&&entries.every(e=>{
    if(!validMoney(e.net)||!validMoney(e.fee))return false;
    const sum=BigInt(e.net)+BigInt(e.fee);
    return sum>0n&&sum<=BigInt(e.shipment.remainingVnd);
  });
  function edit(update:Entry[]) {setEntries(update);agree(false);}
  async function send() {
    if(busy.current||(!attempt&&!valid))return;
    const body:Input=attempt??{requestId:crypto.randomUUID(),accountId,confirmed:true,reference,
      rows:entries.map(e=>({shipmentId:e.shipment.id,expectedVersion:e.shipment.version,netVnd:String(BigInt(e.net)),feeVnd:String(BigInt(e.fee))}))};
    busy.current=true;wait(true);show('');tell('');retry(body);
    try{
      const r=await api.POST('/api/v1/delivery/cod',{body});
      if(!r.data) {
        if(r.response.status>=400&&r.response.status<500&&r.error?.code!=='DELIVERY_REPLAY_MISMATCH'&&(!attempt||r.response.status===409||r.response.status===422)) {
          retry(undefined);agree(false);
        }
        show(r.error?.detail??'Chưa rõ kết quả. Hãy kiểm tra lại cùng lệnh.');
        return;
      }
      retry(undefined);agree(false);setEntries([]);setReference('');tell('Đã ghi nhận COD vào Sổ quỹ.');
      for(const key of ['delivery-cod','shipment','shipments','cashbook','customer-debt','delivery-return-options','delivery-refund-options','print-snapshot'])await cache.invalidateQueries({queryKey:[key]});
    }catch{show('Chưa xác minh được kết quả. Hãy gửi lại cùng yêu cầu.');}
    finally{busy.current=false;wait(false);}
  }
  return <section className="card"><h1>Xác nhận COD thực nhận</h1><Link to="/orders/shipments">Vận đơn</Link>{' · '}<Link to="/cashbook">Sổ quỹ</Link>
    <p>Chỉ ghi số đã vào quỹ và phí hãng thực tế đã trừ. Không chuyển tiền hoặc xác nhận thay ngân hàng.</p>
    <fieldset disabled={locked}><legend>Chứng từ đối soát</legend>
      <label className="field">Tài khoản nhận<select value={accountId} onChange={e=>{select(e.target.value);agree(false);}}>
        <option value="">Chọn tài khoản</option>{options.data?.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
      </select></label>
      <label className="field">Tham chiếu đối soát<input value={reference} maxLength={100} onChange={e=>{setReference(e.target.value);agree(false);}}/></label>
      <label className="field">Tìm vận đơn cần thu<input value={term} maxLength={100} onChange={e=>search(e.target.value)}/></label>
      {options.error&&<p role="alert">{options.error.message}</p>}
      {options.data?.shipments.length===0&&<p>Không tìm thấy vận đơn đã giao còn COD.</p>}
      <ul>{options.data?.shipments.map(s=><li key={s.id}><button type="button" className="button secondary"
        disabled={entries.some(x=>x.shipment.id===s.id)||entries.length>=50}
        onClick={()=>edit([...entries,{shipment:s,net:'',fee:'0'}])}>{s.code} · {s.invoiceCode} · Còn {formatVnd(s.remainingVnd)}{BigInt(s.carrierDebtVnd??'0')>0n?' · Nợ hãng':''}</button></li>)}</ul>
      {entries.map((e,i)=><section key={e.shipment.id}><h3>{e.shipment.code}</h3>
        <label className="field">Tiền thực vào quỹ {e.shipment.code}<input inputMode="numeric" value={e.net} maxLength={18}
          onChange={event=>edit(entries.map((item,j)=>j===i?{...item,net:event.target.value}:item))}/></label>
        <label className="field">Phí hãng đã trừ {e.shipment.code}<input inputMode="numeric" value={e.fee} maxLength={18}
          onChange={event=>edit(entries.map((item,j)=>j===i?{...item,fee:event.target.value}:item))}/></label>
        <button type="button" onClick={()=>edit(entries.filter(item=>item.shipment.id!==e.shipment.id))}>Bỏ {e.shipment.code}</button>
      </section>)}
      <label><input type="checkbox" checked={confirm} onChange={e=>agree(e.target.checked)}/> Xác nhận đã thực nhận các khoản trên</label>
    </fieldset>
    <button type="button" className="button" disabled={pending||(!attempt&&!valid)} onClick={()=>void send()}>
      {attempt?'Kiểm tra lại yêu cầu':'Ghi COD vào Sổ quỹ'}</button>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </section>;
}
