import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api,type paths} from '@mya/api-client';
import {MoneyInput} from '../../app/MoneyInput.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import './delivery-cod.css';

type Route=paths['/api/v1/delivery/cod'];
type Input=Route['post']['requestBody']['content']['application/json'];
type Options=Route['get']['responses'][200]['content']['application/json'];
export type CodShipment=Options['shipments'][number];
export type CodEntry={shipment:CodShipment;net:string;fee:string};
/** Máy chủ nhận tối đa 50 vận đơn trong một chứng từ đối soát. */
export const codLimit=50;
const validMoney=(s:string)=>/^\d{1,18}$/u.test(s);

/** Một chứng từ ghi COD vào Sổ quỹ: dòng vận đơn, quỹ nhận và lệnh gửi có chống ghi lặp. */
export function useCodSettlement(initial:CodEntry[]=[]) {
  const [accountId,select]=useState(''),[reference,setReference]=useState('');
  const [entries,setEntries]=useState(initial),[confirm,agree]=useState(false),[pending,wait]=useState(false);
  const [attempt,retry]=useState<Input>(),[error,show]=useState(''),[message,tell]=useState('');
  const busy=useRef(false),cache=useQueryClient();
  const valid=confirm&&!!accountId&&!!reference.trim()&&entries.length>0&&entries.every(e=>{
    if(!validMoney(e.net)||!validMoney(e.fee))return false;
    const sum=BigInt(e.net)+BigInt(e.fee);
    return sum>0n&&sum<=BigInt(e.shipment.remainingVnd);
  });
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
  return {entries,accountId,reference,confirm,agree,pending,attempt,error,message,valid,send,locked:pending||!!attempt,net:sum('net'),fee:sum('fee'),
    edit(update:CodEntry[]){setEntries(update);agree(false);},
    pickAccount(id:string){select(id);agree(false);},
    refer(text:string){setReference(text);agree(false);}};
}
type Settlement=ReturnType<typeof useCodSettlement>;

export function CodTable({cod}:{cod:Settlement}) {
  const change=(index:number,key:'net'|'fee',value:string)=>cod.edit(cod.entries.map((item,j)=>j===index?{...item,[key]:value}:item));
  return <table className="work-table" data-cards><thead><tr><th scope="col">Vận đơn</th><th scope="col">Hóa đơn</th><th scope="col" className="numeric">COD còn lại</th>
    <th scope="col" className="numeric">Thực vào quỹ</th><th scope="col" className="numeric">Phí hãng đã trừ</th><th scope="col"><span className="sr-only">Bỏ dòng</span></th></tr></thead>
    <tbody>{cod.entries.map((e,i)=><tr key={e.shipment.id}><th scope="row" className="work-code">{e.shipment.code}</th><td className="work-code" data-label="Hóa đơn">{e.shipment.invoiceCode}</td>
      <td className="numeric" data-label="COD còn lại">{formatVnd(e.shipment.remainingVnd)}</td>
      <td className="numeric" data-label="Thực vào quỹ"><MoneyInput className="work-cell-input" aria-label={'Tiền thực vào quỹ '+e.shipment.code} value={e.net} onValueChange={v=>change(i,'net',v)}/></td>
      <td className="numeric" data-label="Phí hãng đã trừ"><MoneyInput className="work-cell-input" aria-label={'Phí hãng đã trừ '+e.shipment.code} value={e.fee} onValueChange={v=>change(i,'fee',v)}/></td>
      <td className="numeric cod-remove-cell"><button type="button" className="cod-remove" aria-label={'Bỏ '+e.shipment.code} title={'Bỏ '+e.shipment.code}
        onClick={()=>cod.edit(cod.entries.filter(item=>item.shipment.id!==e.shipment.id))}><ListToolbarIcon name="close"/></button></td></tr>)}</tbody></table>;
}

export function CodAccount({cod,accounts}:{cod:Settlement;accounts:Options['accounts']|undefined}) {
  return <>
    <label className="field">Tài khoản nhận<select value={cod.accountId} onChange={e=>cod.pickAccount(e.target.value)}>
      <option value="">Chọn tài khoản</option>{accounts?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
    </select></label>
    <label className="field">Tham chiếu đối soát<input value={cod.reference} maxLength={100} onChange={e=>cod.refer(e.target.value)}/></label>
  </>;
}
export function CodTotals({cod}:{cod:Settlement}) {
  return <dl className="work-totals cod-totals"><div><dt>Số vận đơn</dt><dd>{cod.entries.length}</dd></div>
    <div><dt>Phí hãng</dt><dd>{formatVnd(String(cod.fee))}</dd></div><div><dt>Trừ vào COD</dt><dd>{formatVnd(String(cod.net+cod.fee))}</dd></div>
    <div data-main><dt>Thực vào quỹ</dt><dd>{formatVnd(String(cod.net))}</dd></div></dl>;
}
export function CodConfirm({cod}:{cod:Settlement}) {
  return <label className="work-choice"><input type="checkbox" checked={cod.confirm} onChange={e=>cod.agree(e.target.checked)}/> Xác nhận đã thực nhận các khoản trên</label>;
}
