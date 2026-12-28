import {useId,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {MoneyInput} from '../../app/MoneyInput.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {useRecipient,type BookingAddress,type DeliveryCustomer} from './useRecipient.js';
import './delivery.css';

type Input=paths['/api/v1/delivery-invoices']['post']['requestBody']['content']['application/json'];
type Result=paths['/api/v1/delivery-invoices']['post']['responses'][200]['content']['application/json'];
type Cart=Pick<Input,'warehouseId'|'sellerId'|'priceListId'|'requireListPrice'|'lines'|'documentDiscount'|'note'|'bookingId'|'expectedBookingVersion'|'finishReason'>&{customerId?:string};
type OriginShipping={warehouseId:string;shippingVnd:string;recipient:string;phone:string;address:string};
export function DeliveryOrder({cart,goods,deposit=0n,validPricing=true,locked,lock,complete,originShipping,customer,bookingAddress,canReadContact=false,canCollect=true,staff=false,initialExpectedAt=''}:{cart:Cart;customer?:DeliveryCustomer|undefined;bookingAddress?:BookingAddress|undefined;canReadContact?:boolean;canCollect?:boolean;staff?:boolean;initialExpectedAt?:string;originShipping?:OriginShipping|undefined;goods:bigint;deposit?:bigint;validPricing?:boolean;locked:boolean;lock:(v:boolean)=>void;complete:(r:Result)=>void}) {
  const cache=useQueryClient();
  const [form,edit]=useState({shipping:originShipping?.shippingVnd??'0',expectedAt:initialExpectedAt});
  const receiver=useRecipient({customer,canReadContact,fixed:originShipping,bookingAddress,fromBooking:!!cart.bookingId});
  const to=receiver.fields,area=receiver.area;
  const [approvedCart,confirm]=useState<string|false>(false),[pending,wait]=useState(false),[error,show]=useState('');
  const [attempt,retry]=useState<Input>();
  const [paymentEnabled,payEnable]=useState(false),[cash,setCash]=useState(''),[bank,setBank]=useState(''),[bankId,setBankId]=useState('');
  const [receivedReview,setReceived]=useState<string|false>(false);
  const accounts=useQuery({queryKey:['delivery-payment-accounts'],enabled:paymentEnabled,queryFn:async({signal})=>{
    const r=staff?await api.GET('/api/v1/delivery/payment-options',{signal}):await api.GET('/api/v1/cashbook/accounts',{signal});
    if(!r.data)throw Error(r.error?.detail??'Không tải được quỹ.');return r.data.accounts.filter(a=>a.active);
  }});
  const cashFund=accounts.data?.find(a=>a.kind==='CASH'&&a.warehouseId===cart.warehouseId);
  const banks=accounts.data?.filter(a=>a.kind==='BANK')??[];
  const pickedBank=banks.some(a=>a.id===bankId)?bankId:banks.find(a=>a.isDefault)?.id||'';
  const cashVnd=paymentEnabled?BigInt(cash||'0'):0n,bankVnd=paymentEnabled?BigInt(bank||'0'):0n,prepaid=cashVnd+bankVnd;
  const payments=[...(cashVnd>0n&&cashFund?[{accountId:cashFund.id,amountVnd:String(cashVnd)}]:[]),
    ...(bankVnd>0n&&pickedBank?[{accountId:pickedBank,amountVnd:String(bankVnd)}]:[])];
  function clearConsent(){confirm(false);setReceived(false);}
  function editPayment(value:string,update:(value:string)=>void){update(value);clearConsent();}
  const busy=useRef(false);
  const cartKey=JSON.stringify([cart,form,to,area,payments,String(deposit)]);
  const received=receivedReview===cartKey;
  const consent=approvedCart===cartKey;
  if(approvedCart&&!consent)clearConsent();
  const total=goods+BigInt(form.shipping||'0');
  const phone=to.phone.trim(),missingId=useId(),longId=useId();
  const tooLong=(key:'recipient'|'address',max:number)=>to[key].trim().length>max;
  // Các điều kiện để lập hóa đơn. Thiếu mục nào thì nút mờ và nêu đúng mục đó.
  const checks:[boolean,string][]=[
    [cart.lines.length>0,'hàng trong giỏ'],
    [cart.lines.length<=100,'giỏ hàng không quá 100 dòng'],
    [validPricing,'giá và giảm giá hợp lệ'],
    [!!(cart.customerId||originShipping),'khách hàng'],
    [!!cart.warehouseId,'kho'],
    [!receiver.loading,'địa chỉ đã lưu đang tải'],
    [!!to.recipient.trim(),'người nhận'],
    [!tooLong('recipient',120),'tên người nhận không quá 120 ký tự'],
    [/^\+?[0-9]{7,15}$/u.test(phone),phone?'điện thoại nhận gồm 7 đến 15 chữ số':'điện thoại nhận'],
    [!!to.address.trim(),'địa chỉ giao'],
    [!tooLong('address',400),'địa chỉ giao không quá 400 ký tự'],
    [total<=999999999999999999n,'tổng tiền trong giới hạn'],
    [prepaid+deposit<=total,'tiền đã nhận không vượt tổng đơn'],
    [!paymentEnabled||prepaid>0n,'số tiền đã thực nhận'],
    [!paymentEnabled||!!accounts.data&&payments.reduce((n,p)=>n+BigInt(p.amountVnd),0n)===prepaid,'quỹ nhận tiền'],
    [!paymentEnabled||received,'xác nhận đã thực nhận tiền'],
    [consent,'xác nhận lập hóa đơn'],
  ];
  const missing=checks.filter(([done])=>!done).map(([,label])=>label),ready=!missing.length;
  async function send() {
    if(busy.current||(!attempt&&!ready))return;
    const {recipient,phone,address}=to,{shipping,expectedAt}=form;
    const body=attempt??{...cart,customerId:cart.customerId!,requestId:crypto.randomUUID(),recipient,phone,address,...area,
      shippingVnd:String(BigInt(shipping||'0')),expectedTotalVnd:String(total),
      ...(payments.length&&{payments,confirmedReceived:true as const}),...(expectedAt&&{expectedAt:expectedAt+':00+07:00'}),confirmed:true as const};
    busy.current=true;wait(true);show('');retry(body);lock(true);
    try{
      const r=await api.POST('/api/v1/delivery-invoices',{body});
      if(!r.data) {
        if(r.response.status>=400&&r.response.status<500&&r.error?.code!=='DELIVERY_REPLAY_MISMATCH'&&
          (!attempt||r.response.status===409||r.response.status===422)) {retry(undefined);lock(false);clearConsent();}
        show(r.error?.detail??'Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');
        return;
      }
      retry(undefined);lock(false);confirm(false);edit({shipping:'0',expectedAt:''});receiver.clear();payEnable(false);setCash('');setBank('');setBankId('');setReceived(false);complete(r.data);
      await Promise.all([cache.invalidateQueries({queryKey:['shipments']}),cache.invalidateQueries({queryKey:['cashbook']}),cache.invalidateQueries({queryKey:['customer-debt']})]);
    }catch{show('Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');}
    finally{busy.current=false;wait(false);}
  }
  const fields=[['recipient','Người nhận',120],['phone','Điện thoại nhận',16],['address','Địa chỉ giao',400],['shipping','Phí giao hàng',undefined]] as const;
  return <section className="work-form delivery-order" aria-label="Hóa đơn giao hàng"><h2>Bán giao hàng</h2>
    <p className="work-hint">{originShipping?'Đơn web: giữ nguyên người nhận và phí giao.':'Chọn khách cụ thể.'} Khi lập hóa đơn chưa giữ hàng hay xuất kho; chỉ ghi khoản tiền đã thực nhận.</p>
    {receiver.loading&&<p role="status" className="work-hint">Đang tải địa chỉ đã lưu…</p>}
    {receiver.error&&<p role="alert">{receiver.error.message} Bạn vẫn nhập tay được. <button type="button" className="text-link" disabled={locked} onClick={receiver.retry}>Thử lại</button></p>}
    {receiver.options.length>0&&<label className="field delivery-saved">Địa chỉ đã lưu<select value={receiver.chosenId} disabled={locked||receiver.loading} onChange={e=>{receiver.choose(e.target.value);clearConsent();}}>
      <option value="">Chọn địa chỉ hoặc nhập tay</option>{receiver.options.map(a=><option key={a.id} value={a.id}>{a.label}{a.isDefault?' (Mặc định)':''} · {a.recipient} · {a.addressLine}</option>)}</select></label>}
    <div className="work-fields">{fields.map(([key,label,max])=><label key={key} className={key==='address'?'field work-wide':'field'}>{label}
      {key==='shipping'?<MoneyInput disabled={locked||!!originShipping} value={form.shipping} onValueChange={v=>{edit({...form,shipping:v});clearConsent();}}/>
      :<input disabled={locked||!!originShipping||receiver.loading} value={to[key]} inputMode={key==='phone'?'tel':undefined} aria-invalid={key!=='phone'&&tooLong(key,max)||undefined} aria-describedby={key!=='phone'&&tooLong(key,max)?longId+key:undefined} maxLength={key==='phone'||!tooLong(key,max)?max:undefined}
        onChange={e=>{receiver.type(key,e.target.value);clearConsent();}}/>}
      {key!=='shipping'&&key!=='phone'&&tooLong(key,max)&&<small className="field-error" id={longId+key}>Dài {to[key].trim().length}/{max} ký tự, hãy rút gọn.</small>}</label>)}<label className="field">Dự kiến giao<input type="datetime-local" aria-label="Dự kiến giao (giờ Việt Nam)" disabled={locked}
        value={form.expectedAt} onChange={e=>{edit({...form,expectedAt:e.target.value});clearConsent();}}/></label></div>
    {canCollect&&<label className="work-choice"><input type="checkbox" disabled={locked} checked={paymentEnabled} onChange={e=>{payEnable(e.target.checked);clearConsent();}}/> Đã nhận tiền trước khi giao</label>}
    {paymentEnabled&&<fieldset className="delivery-paid" disabled={locked}><legend>Tiền đã thực nhận</legend>
      {accounts.isPending&&<p role="status">Đang tải quỹ</p>}{accounts.error&&<p role="alert">{accounts.error.message}</p>}
      <div className="work-fields">
      <label className="field">Tiền mặt<MoneyInput aria-label={'Tiền mặt ('+(cashFund?.name??'chưa có quỹ của kho')+')'} value={cash} disabled={!cashFund} onValueChange={v=>editPayment(v,setCash)}/><small className="work-hint">{cashFund?.name??'Chưa có quỹ của kho'}</small></label>
      <label className="field">Chuyển khoản<MoneyInput value={bank} onValueChange={v=>editPayment(v,setBank)}/></label>
      {bankVnd>0n&&<label className="field work-wide">Tài khoản nhận<select value={pickedBank} onChange={e=>{setBankId(e.target.value);clearConsent();}}><option value="">Chọn tài khoản</option>{banks.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      </div>
      <label className="work-choice"><input type="checkbox" checked={received} onChange={e=>{setReceived(e.target.checked?cartKey:false);confirm(false);}}/> Xác nhận đã thực nhận đúng số tiền và quỹ</label>
    </fieldset>}
    <div className="delivery-submit">
      <p className="delivery-cod-total">COD dự kiến: <strong>{formatVnd(String(total-deposit-prepaid))}</strong></p>
      <label className="work-choice"><input type="checkbox" disabled={locked} checked={consent} onChange={e=>confirm(e.target.checked?cartKey:false)}/> Xác nhận lập hóa đơn và vận đơn Chờ xử lý</label>
      {error&&<p role="alert">{error}</p>}
      {!attempt&&!locked&&!ready&&<p className="work-hint" id={missingId}>Còn thiếu: {missing.join(', ')}.</p>}
      <button type="button" className="button" aria-describedby={missingId} disabled={pending||(!attempt&&!ready)} onClick={()=>void send()}>
        {pending?'Đang lưu…':attempt?'Kiểm tra lại yêu cầu':'Lập hóa đơn giao hàng'}</button>
    </div>
  </section>;
}
