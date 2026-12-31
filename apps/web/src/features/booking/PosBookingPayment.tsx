import {useEffect,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type components} from '@mya/api-client';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=components['schemas']['BookingInput'];
type Receipt={requestId:string;expectedVersion:number;note:string;confirmed:true;accountId:string;amountVnd:string};
type Attempt={body:Input;open:boolean;deposit?:{accountId:string;amountVnd:string}};
type Saved={id:string;code:string;opened:boolean;/** Lệnh ghi cọc đã gửi; giữ nguyên để gửi lại không thu hai lần. */receipt?:Receipt|undefined};
/** Phần thanh toán của tab Đặt hàng: tạo phiếu, mở phiếu rồi ghi cọc tiền mặt. Bước nào xong thì gửi lại không làm lại bước đó. */
export function PosBookingPayment({cart,total,allowed,active,warehouseId,canDeposit,canReadContact,lock,completed}:{
  cart:Omit<Input,'requestId'>;total:bigint;allowed:boolean;active:boolean;warehouseId:string;canDeposit:boolean;canReadContact:boolean;
  lock:(value:boolean)=>void;completed:(message:string)=>void}) {
  const cache=useQueryClient();
  const [cash,setCash]=useState(''),[fundId,setFundId]=useState(''),[consent,setConsent]=useState('');
  const [expectedAt,setExpectedAt]=useState(''),[address,setAddress]=useState({owner:'',id:''});
  const [attempt,setAttempt]=useState<Attempt>(),[saved,setSaved]=useState<Saved>();
  const [pending,setPending]=useState(false),[error,setError]=useState('');
  const busy=useRef(false),waiting=pending||!!attempt,customerId=cart.customerId;
  const accounts=useQuery({queryKey:['pos-booking-funds'],enabled:canDeposit,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/cashbook/accounts',{signal});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được quỹ tiền mặt.');
    return r.data.accounts.filter(a=>a.kind==='CASH'&&a.active);
  }});
  const addresses=useQuery({queryKey:['pos-booking-addresses',customerId],enabled:canReadContact&&!!customerId,gcTime:0,retry:false,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/customers/{id}/addresses',{signal,params:{path:{id:customerId!}}});
    if(!r.data)throw new Error('Không tải được địa chỉ nhận hàng.');
    return r.data.items.filter(item=>item.purpose==='SHIPPING'&&item.active);
  }});
  const funds=accounts.data??[],fund=funds.find(a=>a.id===fundId)??funds.find(a=>a.warehouseId===warehouseId)??funds[0];
  const addressId=address.owner===customerId?address.id:'';
  const amount=canDeposit?BigInt(cash||'0'):0n;
  // Đổi khách, tiền hoặc quỹ thì phải xác nhận lại.
  const key=JSON.stringify([customerId,String(amount),fund?.id,String(total)]),confirmed=consent===key;
  const problem=amount===0n?'':!customerId?'Chọn khách trước khi nhận tiền.':amount>total?'Tiền nhận không được vượt tổng phiếu.':!fund&&!accounts.isPending?'Chưa có quỹ tiền mặt đang dùng.':'';
  const ready=allowed&&(amount===0n||!problem&&!!fund&&confirmed);
  const chips=total>0n?[...new Set([(total/2n+999n)/1000n*1000n,total])].filter(value=>value<=total):[];
  function finish(message:string) {
    setAttempt(undefined);setSaved(undefined);setError('');lock(false);setCash('');setFundId('');setConsent('');setExpectedAt('');setAddress({owner:'',id:''});
    void cache.invalidateQueries({queryKey:['bookings']});void cache.invalidateQueries({queryKey:['pos-items']});void cache.invalidateQueries({queryKey:['cashbook']});
    completed(message);
  }
  async function submit(open:boolean) {
    if(busy.current||(!attempt&&(!ready||!open&&amount>0n)))return;
    const run:Attempt=attempt??{open,...(open&&amount>0n&&fund&&{deposit:{accountId:fund.id,amountVnd:String(amount)}}),
      body:{...cart,requestId:crypto.randomUUID(),...(addressId&&{shippingAddressId:addressId}),...(expectedAt&&{expectedAt:expectedAt+':00+07:00'})}};
    const refused=(status:number)=>status===409||status===422||!attempt&&status>=400&&status<500;
    busy.current=true;setPending(true);setError('');setAttempt(run);lock(true);
    let step=saved;
    const keep=(next:Saved)=>{step=next;setSaved(next);};
    try {
      if(!step) {
        const r=await api.POST('/api/v1/bookings',{body:run.body});
        if(!r.data) {
          const again=!refused(r.response.status);
          if(!again){setAttempt(undefined);lock(false);}
          setError((r.error?.detail??'Chưa tạo được phiếu đặt.')+(again?' Hãy gửi lại cùng yêu cầu.':''));return;
        }
        keep({id:r.data.id,code:r.data.code,opened:r.data.status==='OPEN'});
      }
      const path={id:step!.id};
      if(run.open&&!step!.opened) {
        const r=await api.POST('/api/v1/bookings/{id}/open',{params:{path}});
        if(!r.data){setError(r.error?.detail??'Chưa mở được phiếu đặt.');return;}
        keep({...step!,opened:true});
      }
      if(run.deposit) {
        if(!step!.receipt) {
          const info=await api.GET('/api/v1/bookings/{id}/deposits',{params:{path}});
          if(!info.data){setError(info.error?.detail??'Chưa đọc được tiền cọc của phiếu.');return;}
          keep({...step!,receipt:{...run.deposit,requestId:crypto.randomUUID(),expectedVersion:info.data.version,confirmed:true,note:'Khách đặt cọc '+step!.code}});
        }
        const r=await api.POST('/api/v1/bookings/{id}/deposits',{params:{path},body:step!.receipt!});
        if(!r.data) {
          if([409,422].includes(r.response.status))keep({...step!,receipt:undefined});
          setError(r.error?.detail??'Hãy gửi lại cùng yêu cầu.');return;
        }
      }
      finish('Đã '+(run.open?'đặt hàng ':'lưu phiếu tạm ')+step!.code+(run.deposit?' · Đã nhận cọc '+formatVnd(run.deposit.amountVnd):''));
    } catch {setError('Chưa rõ kết quả. Hãy gửi lại cùng yêu cầu, không tạo phiếu mới.');}
    finally {busy.current=false;setPending(false);}
  }
  const deposit=attempt?.deposit&&formatVnd(attempt.deposit.amountVnd);
  /** Đã gửi lệnh ghi cọc mà chưa có kết quả: tiền có thể đã vào quỹ. */
  const unsure=!!saved?.receipt;
  function later(booking:Saved) {
    finish(booking.code+' đã được lưu. '+(unsure?'Chưa rõ tiền cọc '+deposit+' đã ghi hay chưa. Mở phiếu trong trang Đặt hàng, xem tab Đặt cọc trước khi thu lại.'
      :deposit?'Chưa ghi tiền cọc '+deposit+'. Làm tiếp trong trang Đặt hàng.':'Làm tiếp trong trang Đặt hàng.'));
  }
  const send=useRef(submit);
  useEffect(()=>{send.current=submit;});
  useEffect(()=>{
    if(!active)return;
    const shortcut=(event:KeyboardEvent)=>{
      if(event.key!=='F9'||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||document.querySelector('[role="dialog"][data-state="open"]'))return;
      event.preventDefault();void send.current(true);
    };
    document.addEventListener('keydown',shortcut);
    return ()=>document.removeEventListener('keydown',shortcut);
  },[active]);
  return <section aria-label="Đặt hàng" className="pos-payment"><h2 className="sr-only">Đặt hàng</h2>
    {canDeposit&&<>
      <label className="pos-row">Khách thanh toán<MoneyInput value={cash} disabled={waiting} placeholder="0" onValueChange={setCash}/></label>
      {chips.length>0&&<div className="pos-tender"><div className="pos-chips" role="group" aria-label="Gợi ý tiền cọc">{chips.map(value=><button key={String(value)} type="button" disabled={waiting} onClick={()=>setCash(String(value))}>{formatVnd(String(value))}</button>)}</div></div>}
      {amount>0n&&<>
        {funds.length>1&&<label className="pos-row">Quỹ tiền mặt<select value={fund?.id??''} disabled={waiting} onChange={e=>setFundId(e.target.value)}>{funds.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
        {amount<=total&&<p className="pos-row pos-change">Còn lại khi giao <strong>{formatVnd(String(total-amount))}</strong></p>}
        {accounts.error&&<p role="alert" className="pos-alert">{accounts.error.message} <button type="button" className="text-link" onClick={()=>void accounts.refetch()}>Thử lại</button></p>}
      </>}
    </>}
    {canReadContact&&!!customerId&&(addresses.error?<p role="alert" className="pos-alert">{addresses.error.message} <button type="button" className="text-link" onClick={()=>void addresses.refetch()}>Thử lại</button></p>
      :!!addresses.data?.length&&<label className="field">Địa chỉ nhận hàng<select value={addressId} disabled={waiting} onChange={e=>setAddress({owner:customerId,id:e.target.value})}>
        <option value="">Không chọn địa chỉ</option>{addresses.data.map(a=><option key={a.id} value={a.id}>{a.label}{a.isDefault?' (Mặc định)':''} · {a.addressLine}</option>)}</select></label>)}
    <label className="pos-row">Thời gian giao hàng<input type="datetime-local" className="pos-when" aria-label="Thời gian giao hàng dự kiến (giờ Việt Nam)" value={expectedAt} disabled={waiting} onChange={e=>setExpectedAt(e.target.value)}/></label>
    <div className="pos-submit">
      {amount>0n&&(problem?<p role="alert" className="pos-alert">{problem}</p>
        :<label className="work-choice"><input type="checkbox" checked={confirmed} disabled={waiting} onChange={e=>setConsent(e.target.checked?key:'')}/> Xác nhận đã nhận {formatVnd(String(amount))} tiền mặt</label>)}
      {error&&<p role="alert" className="pos-alert">{saved&&(saved.opened?'Đã đặt hàng '+saved.code+(unsure?' nhưng chưa rõ tiền cọc đã ghi hay chưa. ':' nhưng chưa ghi được tiền cọc. '):'Đã lưu phiếu tạm '+saved.code+' nhưng chưa mở được. ')}{error}</p>}
      <div className="pos-submit-row">
        {attempt?saved&&!pending&&<button type="button" className="button secondary" onClick={()=>later(saved)}>Để làm sau</button>
          :<button type="button" className="button secondary" disabled={!ready||amount>0n} title={amount>0n?'Phiếu tạm không nhận tiền cọc':undefined} onClick={()=>void submit(false)}>Lưu tạm</button>}
        <button type="button" className="button" disabled={pending||(!attempt&&!ready)} onClick={()=>void submit(true)}>{pending?'Đang ghi nhận…':attempt?'Gửi lại':<>Đặt hàng <span className="pos-key">(F9)</span></>}</button>
      </div>
    </div>
  </section>;
}
