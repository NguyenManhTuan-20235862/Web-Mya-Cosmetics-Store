import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {MoneyInput} from '../../app/MoneyInput.js';
type Route=paths['/api/v1/pos/checkout']['post'];
type Input=Route['requestBody']['content']['application/json'];
type Result=Route['responses'][200]['content']['application/json'];
type Cart=Pick<Input,'warehouseId'|'sellerId'|'priceListId'|'requireListPrice'|'customerId'|'expectedTotalVnd'|'lines'|'documentDiscount'|'note'>;
type Bank={id:string;name:string};
type Method='cash'|'bank'|'both';
const methods:[Method,string][]=[['cash','Tiền mặt'],['bank','Chuyển khoản'],['both','Kết hợp']];
/** Số khách thường đưa: đúng số cần trả, rồi các mức làm tròn lên theo mệnh giá. */
export function suggestions(due:bigint) {
  if(due<=0n)return [];
  const amounts=new Set([due]);
  for(const step of [1000n,10000n,50000n,100000n,200000n,500000n])amounts.add((due+step-1n)/step*step);
  return [...amounts].sort((a,b)=>a<b?-1:1).slice(0,6);
}

export function PosPayment({cart,banks,allowed,lock,completed,allowCredit=true,bankSettings}:{/** Đường dẫn mở khai báo tài khoản khi người dùng có quyền. */bankSettings?:string|undefined;cart:Cart;banks:Bank[];allowed:boolean;allowCredit?:boolean;
  lock:(value:boolean)=>void;completed:(receipt:Result)=>void}) {
  const cache=useQueryClient();
  const [method,setMethod]=useState<Method>('cash');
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
  function edit(value:string,set:(v:string)=>void) {set(value);resetConsent();}
  /** Bỏ số tiền của phương thức không dùng nữa để không ghi nhầm. */
  function chooseMethod(next:Method) {
    setMethod(next);
    if(next==='cash'){setBank('');bankAccount('');}
    if(next==='bank')setCash('');
    resetConsent();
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
      setAttempt(undefined);lock(false);setCash('');setBank('');bankAccount('');setMethod('cash');resetConsent();completed(r.data);
      await Promise.all([cache.invalidateQueries({queryKey:['invoices']}),cache.invalidateQueries({queryKey:['pos-items']}),
        cache.invalidateQueries({queryKey:['cashbook']})]);
    } catch {
      setError('Chưa xác minh được kết quả. Hãy gửi lại cùng yêu cầu, không tạo giao dịch mới.');
    } finally {busy.current=false;setPending(false);}
  }
  const chips=method==='bank'?(total>0n?[total]:[]):suggestions(difference);
  return <section aria-label="Thanh toán" className="pos-payment"><h2 className="sr-only">Thanh toán</h2>
    {method!=='bank'&&<label className="pos-row">Tiền mặt khách đưa<MoneyInput value={cash} disabled={waiting} placeholder="0" onValueChange={v=>edit(v,setCash)}/></label>}
    {method!=='cash'&&<label className="pos-row">Chuyển khoản đã nhận<MoneyInput value={bank} disabled={waiting} placeholder="0" onValueChange={v=>edit(v,setBank)}/></label>}
    <div className="pos-methods" role="radiogroup" aria-label="Phương thức thanh toán">{methods.map(([key,text])=><label key={key} className="work-choice">
      <input type="radio" checked={method===key} disabled={waiting} onChange={()=>chooseMethod(key)}/> {text}</label>)}</div>
    {(chips.length>0||method!=='cash')&&<div className="pos-tender">
      {chips.length>0&&<div className="pos-chips" role="group" aria-label={method==='bank'?'Nhận đủ bằng chuyển khoản':'Gợi ý số tiền'}>{chips.map(amount=><button key={String(amount)} type="button" disabled={waiting}
        onClick={()=>edit(String(amount),method==='bank'?setBank:setCash)}>{formatVnd(String(amount))}</button>)}</div>}
      {method!=='cash'&&(banks.length?<label className="field">Tài khoản nhận<select value={bankId} disabled={waiting} onChange={e=>{bankAccount(e.target.value);resetConsent();}}>
        <option value="">Chọn tài khoản</option>{banks.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        :<p className="pos-no-bank">Chưa có tài khoản ngân hàng.{bankSettings?<a className="text-link" href={bankSettings} target="_blank" rel="noopener">Thêm tài khoản (mở thẻ mới)</a>:' Báo Admin thêm tài khoản.'}</p>)}
    </div>}
    {difference>cashValue?<div className="pos-result" data-tone="due"><p>Còn phải thu: <strong>{formatVnd(String(difference-cashValue))}</strong></p>{cart.customerId&&allowCredit
      ?<label className="work-choice"><input type="checkbox" checked={credit} disabled={waiting} onChange={e=>{setCredit(e.target.checked);confirm(false);}}/> Ghi phải thu cho khách đã chọn</label>
      :<p>{allowCredit?'Chọn khách cụ thể để ghi phải thu.':'Hãy thu đủ tiền tại quầy.'}</p>}</div>
      :(total>0n||cashValue>0n)&&<p className="pos-row pos-change">Tiền thừa trả khách <strong>{formatVnd(String(change))}</strong></p>}
    <div className="pos-submit">
      <label className="work-choice"><input type="checkbox" checked={confirmed} disabled={waiting} onChange={e=>confirm(e.target.checked)}/> Xác nhận khoản tiền đã nhận</label>
      <button className="button" type="button" disabled={pending||(!attempt&&!ready)} onClick={()=>void submit()}>
        {pending?'Đang ghi nhận…':attempt?'Kiểm tra lại giao dịch':'Thanh toán'}</button>
      {error&&<p role="alert" className="pos-alert">{error}</p>}
    </div>
  </section>;
}
