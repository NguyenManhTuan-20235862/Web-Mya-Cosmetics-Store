import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {formatVnd} from '../cashbook/cashbook-request.js';

type Input=paths['/api/v1/delivery-invoices']['post']['requestBody']['content']['application/json'];
type Result=paths['/api/v1/delivery-invoices']['post']['responses'][200]['content']['application/json'];
type Cart=Pick<Input,'warehouseId'|'priceListId'|'lines'|'documentDiscount'|'bookingId'|'expectedBookingVersion'>&{customerId?:string};
export function DeliveryOrder({cart,goods,deposit=0n,validPricing=true,locked,lock,complete}:{cart:Cart;goods:bigint;deposit?:bigint;validPricing?:boolean;locked:boolean;lock:(v:boolean)=>void;complete:(r:Result)=>void}) {
  const cache=useQueryClient();
  const [form,edit]=useState({recipient:'',phone:'',address:'',shipping:'0',expectedAt:''});
  const [approvedCart,confirm]=useState<string|false>(false),[pending,wait]=useState(false),[error,show]=useState('');
  const [attempt,retry]=useState<Input>();
  const busy=useRef(false);
  const cartKey=JSON.stringify(cart);
  const consent=approvedCart===cartKey;
  if(approvedCart&&!consent)confirm(false);
  const total=goods+BigInt(form.shipping||'0');
  const ready=validPricing&&!!cart.customerId&&!!cart.warehouseId&&cart.lines.length>0&&cart.lines.length<=100
    &&form.recipient.trim()&&/^\+?[0-9]{7,15}$/u.test(form.phone.trim())&&form.address.trim()
    &&total<=999999999999999999n&&consent;
  async function send() {
    if(busy.current||(!attempt&&!ready))return;
    const {recipient,phone,address,shipping,expectedAt}=form;
    const body=attempt??{...cart,customerId:cart.customerId!,requestId:crypto.randomUUID(),recipient,phone,address,
      shippingVnd:String(BigInt(shipping||'0')),expectedTotalVnd:String(total),
      ...(expectedAt&&{expectedAt:expectedAt+':00+07:00'}),confirmed:true as const};
    busy.current=true;wait(true);show('');retry(body);lock(true);
    try{
      const r=await api.POST('/api/v1/delivery-invoices',{body});
      if(!r.data) {
        if(r.response.status>=400&&r.response.status<500&&r.error?.code!=='DELIVERY_REPLAY_MISMATCH'&&
          (!attempt||r.response.status===409||r.response.status===422)) {retry(undefined);lock(false);confirm(false);}
        show(r.error?.detail??'Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');
        return;
      }
      retry(undefined);lock(false);confirm(false);edit({recipient:'',phone:'',address:'',shipping:'0',expectedAt:''});complete(r.data);
      await cache.invalidateQueries({queryKey:['shipments']});
    }catch{show('Chưa rõ kết quả. Hãy kiểm tra lại cùng yêu cầu.');}
    finally{busy.current=false;wait(false);}
  }
  const fields=[['recipient','Người nhận',120],['phone','Điện thoại nhận',16],['address','Địa chỉ giao',400],['shipping','Phí giao hàng',18]] as const;
  return <section aria-label="Hóa đơn giao hàng"><h2>Bán giao hàng</h2>
    <p>Chọn khách cụ thể. Khi lập hóa đơn chưa giữ hàng, chưa xuất kho và chưa ghi nhận tiền.</p>
    <div className="form-fields">{fields.map(([key,label,max])=><label key={key} className="field">{label}
      <input disabled={locked} value={form[key]} maxLength={max} onChange={e=>{
        if(key==='shipping'&&!/^\d{0,18}$/u.test(e.target.value))return;
        edit({...form,[key]:e.target.value});confirm(false);
      }}/></label>)}<label className="field">Dự kiến giao (giờ Việt Nam)<input type="datetime-local" disabled={locked}
        value={form.expectedAt} onChange={e=>{edit({...form,expectedAt:e.target.value});confirm(false);}}/></label></div>
    <p>COD dự kiến: {formatVnd(String(total-deposit))}</p>
    <label><input type="checkbox" disabled={locked} checked={consent} onChange={e=>confirm(e.target.checked?cartKey:false)}/> Xác nhận lập hóa đơn và vận đơn Chờ xử lý</label>{' '}
    <button type="button" className="button" disabled={pending||(!attempt&&!ready)} onClick={()=>void send()}>
      {pending?'Đang lưu…':attempt?'Kiểm tra lại yêu cầu':'Lập hóa đơn giao hàng'}</button>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
