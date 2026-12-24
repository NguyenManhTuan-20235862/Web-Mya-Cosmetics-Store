import {useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import './delivery-cod.css';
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
  const sum=(key:'net'|'fee')=>entries.reduce((total,e)=>validMoney(e[key])?total+BigInt(e[key]):total,0n);
  const net=sum('net'),fee=sum('fee');
  function change(index:number,key:'net'|'fee',value:string){edit(entries.map((item,j)=>j===index?{...item,[key]:value}:item));}
  return <div className="work-page cod-page">
    <header className="work-bar"><h1>Xác nhận COD thực nhận</h1>
      <div className="work-bar-actions"><Link className="button secondary" to="/orders/shipments">Vận đơn</Link><Link className="button secondary" to="/cashbook">Sổ quỹ</Link></div>
    </header>
    <div className="work-body">
      <section className="work-frame" aria-label="Vận đơn đối soát"><fieldset className="cod-lines" disabled={locked}>
        <div className="cod-find">
          <label className="field">Tìm vận đơn cần thu<input value={term} maxLength={100} placeholder="Mã vận đơn hoặc hóa đơn" onChange={e=>search(e.target.value)}/></label>
          {options.isPending&&<p role="status">Đang tải vận đơn…</p>}
          {options.error&&<p role="alert">{options.error.message}</p>}
          {options.data?.shipments.length===0&&<p className="work-hint">Không tìm thấy vận đơn đã giao còn COD.</p>}
          {!!options.data?.shipments.length&&<ul className="cod-options">{options.data.shipments.map(s=>{
            const added=entries.some(x=>x.shipment.id===s.id);
            return <li key={s.id}><button type="button" disabled={added||entries.length>=50} onClick={()=>edit([...entries,{shipment:s,net:'',fee:'0'}])}>
              <strong>{s.code}</strong><span>{s.invoiceCode}{BigInt(s.carrierDebtVnd??'0')>0n?' · Nợ hãng':''}</span>
              <span className="cod-remaining">Còn {formatVnd(s.remainingVnd)}</span><ListToolbarIcon name={added?'check':'plus'}/></button></li>;
          })}</ul>}
        </div>
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Khoản COD ghi nhận">
          <table className="work-table" data-cards><thead><tr><th scope="col">Vận đơn</th><th scope="col">Hóa đơn</th><th scope="col" className="numeric">COD còn lại</th>
            <th scope="col" className="numeric">Thực vào quỹ</th><th scope="col" className="numeric">Phí hãng đã trừ</th><th scope="col"><span className="sr-only">Bỏ dòng</span></th></tr></thead>
            <tbody>{entries.map((e,i)=><tr key={e.shipment.id}><th scope="row" className="work-code">{e.shipment.code}</th><td className="work-code" data-label="Hóa đơn">{e.shipment.invoiceCode}</td>
              <td className="numeric" data-label="COD còn lại">{formatVnd(e.shipment.remainingVnd)}</td>
              <td className="numeric" data-label="Thực vào quỹ"><input className="work-cell-input" aria-label={'Tiền thực vào quỹ '+e.shipment.code} inputMode="numeric" value={e.net} maxLength={18} onChange={event=>change(i,'net',event.target.value)}/></td>
              <td className="numeric" data-label="Phí hãng đã trừ"><input className="work-cell-input" aria-label={'Phí hãng đã trừ '+e.shipment.code} inputMode="numeric" value={e.fee} maxLength={18} onChange={event=>change(i,'fee',event.target.value)}/></td>
              <td className="numeric cod-remove-cell"><button type="button" className="cod-remove" aria-label={'Bỏ '+e.shipment.code} title={'Bỏ '+e.shipment.code}
                onClick={()=>edit(entries.filter(item=>item.shipment.id!==e.shipment.id))}><ListToolbarIcon name="close"/></button></td></tr>)}</tbody></table>
          {!entries.length&&<p className="work-state">Chọn vận đơn ở trên để ghi số tiền đã nhận.</p>}
        </div>
      </fieldset></section>
      <aside className="work-filter cod-side" aria-label="Chứng từ đối soát">
        <fieldset disabled={locked} className="cod-fields"><legend>Chứng từ đối soát</legend>
          <label className="field">Tài khoản nhận<select value={accountId} onChange={e=>{select(e.target.value);agree(false);}}>
            <option value="">Chọn tài khoản</option>{options.data?.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select></label>
          <label className="field">Tham chiếu đối soát<input value={reference} maxLength={100} onChange={e=>{setReference(e.target.value);agree(false);}}/></label>
          <dl className="work-totals cod-totals"><div><dt>Số vận đơn</dt><dd>{entries.length}</dd></div>
            <div><dt>Phí hãng</dt><dd>{formatVnd(String(fee))}</dd></div><div><dt>Trừ vào COD</dt><dd>{formatVnd(String(net+fee))}</dd></div>
            <div data-main><dt>Thực vào quỹ</dt><dd>{formatVnd(String(net))}</dd></div></dl>
          <label className="work-choice"><input type="checkbox" checked={confirm} onChange={e=>agree(e.target.checked)}/> Xác nhận đã thực nhận các khoản trên</label>
        </fieldset>
        {error&&<p role="alert">{error}</p>}{message&&<p role="status" className="cod-done">{message}</p>}
        <button type="button" className="button" disabled={pending||(!attempt&&!valid)} onClick={()=>void send()}>
          {attempt?'Kiểm tra lại yêu cầu':'Ghi COD vào Sổ quỹ'}</button>
        <p className="work-hint">Chỉ ghi số đã vào quỹ và phí hãng thực tế đã trừ. Không chuyển tiền hoặc xác nhận thay ngân hàng.</p>
      </aside>
    </div>
  </div>;
}
