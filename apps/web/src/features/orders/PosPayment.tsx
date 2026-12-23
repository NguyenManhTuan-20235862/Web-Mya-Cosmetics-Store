import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
type Route=paths['/api/v1/pos/checkout']['post'];
type Input=Route['requestBody']['content']['application/json'];
type Result=Route['responses'][200]['content']['application/json'];
type Cart=Pick<Input,'warehouseId'|'sellerId'|'priceListId'|'customerId'|'expectedTotalVnd'|'lines'|'documentDiscount'>;
type Bank={id:string;name:string};

export function PosPayment({cart,banks,allowed,lock,completed,allowCredit=true}:{cart:Cart;banks:Bank[];allowed:boolean;allowCredit?:boolean;
  lock:(value:boolean)=>void;completed:(receipt:Result)=>void}) {
  const cache=useQueryClient();
  const [cash,setCash]=useState('');
  const [bank,setBank]=useState('');
  const [bankId,bankAccount]=useState('');
  const [confirmed,confirm]=useState(false);
  const [credit,setCredit]=useState(false);
  const [pending,setPending]=useState(false);
  const [attempt,setAttempt]=useState<Input>();
  const [error,setError]=useState('');
  const busy=useRef(false);
  const waiting=pending||!!attempt;
  // Keep the frozen retry payload, but never carry consent to a different sale.
  const cartKey=JSON.stringify(cart);
  const [reviewedCart,setReviewedCart]=useState(cartKey);
  function resetConsent() {
    confirm(false);
    setCredit(false);
  }
  if (reviewedCart!==cartKey) {
    setReviewedCart(cartKey);
    resetConsent();
  }
  const cashValue=BigInt(cash||'0'),bankValue=BigInt(bank||'0'),total=BigInt(cart.expectedTotalVnd);
  const difference=total-bankValue;
  const change=difference>=0n&&cashValue>difference?cashValue-difference:0n;
  const ready=allowed&&confirmed&&bankValue<=total&&(bankValue===0n||!!bankId)&&(cashValue>=difference||Boolean(allowCredit&&cart.customerId&&credit))
    &&!(difference===0n&&cashValue>0n);
  function edit(value:string,set:(v:string)=>void) {
    if(/^\d{0,18}$/u.test(value)){set(value);resetConsent();}
  }
  async function submit() {
    if(busy.current||(!attempt&&!ready)) return;
    const body:Input=attempt??{...cart,requestId:crypto.randomUUID(),cashTenderVnd:String(cashValue),bankVnd:String(bankValue),
      ...(bankValue>0n&&{bankAccountId:bankId}),...(allowCredit&&credit&&cashValue<difference&&{allowReceivable:true as const}),confirmed:true};
    busy.current=true;setPending(true);setError('');setAttempt(body);lock(true);
    try {
      const r=await api.POST('/api/v1/pos/checkout',{body});
      if(!r.data) {
        const message=r.error?.detail??'Chưa xác minh được kết quả.';
        if(r.error?.code!=='POS_REPLAY_MISMATCH'&&r.response.status>=400&&r.response.status<500&&(!attempt||r.response.status===409||r.response.status===422)) {
          setAttempt(undefined);lock(false);resetConsent();setError(message);
        } else setError(message+' Hãy gửi lại cùng yêu cầu để kiểm tra.');
        return;
      }
      setAttempt(undefined);lock(false);setCash('');setBank('');bankAccount('');resetConsent();completed(r.data);
      await Promise.all([cache.invalidateQueries({queryKey:['invoices']}),cache.invalidateQueries({queryKey:['pos-items']}),
        cache.invalidateQueries({queryKey:['cashbook']})]);
    } catch {
      setError('Chưa xác minh được kết quả. Hãy gửi lại cùng yêu cầu, không tạo giao dịch mới.');
    } finally {busy.current=false;setPending(false);}
  }
  return <section aria-label="Thanh toán thử" className="pos-payment"><h2>Thanh toán</h2>
    <div className="pos-payment-fields">
      <label className="field">Tiền mặt khách đưa<input inputMode="numeric" value={cash} disabled={waiting} onChange={e=>edit(e.target.value,setCash)}/></label>
      <label className="field">Chuyển khoản đã nhận<input inputMode="numeric" value={bank} disabled={waiting} onChange={e=>edit(e.target.value,setBank)}/></label>
      {bankValue>0n&&<label className="field pos-wide">Tài khoản nhận<select value={bankId} disabled={waiting} onChange={e=>{bankAccount(e.target.value);resetConsent();}}>
        <option value="">Chọn tài khoản</option>{banks.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
      </select></label>}
    </div>
    {difference>cashValue?<div className="pos-result" data-tone="due"><p>Còn phải thu: <strong>{formatVnd(String(difference-cashValue))}</strong></p>{cart.customerId&&allowCredit
      ?<label className="work-choice"><input type="checkbox" checked={credit} disabled={waiting} onChange={e=>{setCredit(e.target.checked);confirm(false);}}/> Ghi phải thu cho khách đã chọn</label>
      :<p>{allowCredit?'Chọn khách cụ thể để ghi phải thu.':'Hãy thu đủ tiền tại quầy.'}</p>}</div>
      :<p className="pos-result">Tiền thối: <strong>{formatVnd(String(change))}</strong></p>}
    <div className="pos-submit">
      <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={waiting} onChange={e=>confirm(e.target.checked)}/> Xác nhận khoản tiền đã nhận (chỉ ghi sổ thử)</label>
      <button className="button" type="button" disabled={pending||(!attempt&&!ready)} onClick={()=>void submit()}>
        {pending?'Đang ghi nhận…':attempt?'Kiểm tra lại giao dịch':'Ghi nhận hóa đơn'}</button>
      {error&&<p role="alert" className="pos-alert">{error}</p>}
    </div>
  </section>;
}
