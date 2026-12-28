import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';

const count=new Intl.NumberFormat('vi-VN');

export function BookingStockHint({onHand,quantity,factor,baseUnit}:{onHand:number|null|undefined;quantity:string;factor:number|undefined;baseUnit:string|null|undefined}){
  if(onHand==null)return <span className="work-hint">Chưa rõ tồn hiện có.</span>;
  const exceeded=!!factor&&Number.isInteger(factor)&&factor>0&&/^\d{1,18}$/u.test(quantity)&&BigInt(quantity)>0n&&BigInt(quantity)*BigInt(factor)>BigInt(onHand);
  const available='Tồn hiện có '+count.format(onHand)+(baseUnit?' '+baseUnit:' (đơn vị cơ bản)');
  return exceeded?<span className="booking-stock-warning" role="status">Đặt vượt tồn. {available}</span>:<span className="work-hint">{available}</span>;
}

/** Only request alternate selling units if the cashier opens the existing row's selector. */
export function BookingDraftUnitPicker({accountId,productId,unitId,baseUnitId,label,disabled,onChange}:{
  accountId:string;productId:string;unitId?:string|undefined;baseUnitId?:string|undefined;label:string;disabled:boolean;
  onChange:(unit:{unitId:string;name:string;factor:number})=>void;
}){
  const [expanded,setExpanded]=useState(false);
  const units=useQuery({queryKey:['booking-units',accountId,productId],enabled:expanded,retry:false,queryFn:async({signal})=>{
    const {data,error}=await api.GET('/api/v1/products/{id}/units',{params:{path:{id:productId}},signal});
    if(!data)throw new Error(error?.detail??'Không tải được đơn vị bán.');
    return data.filter(row=>row.active&&row.directSale);
  }});
  return <div className="booking-unit-picker">
    {!expanded?<button type="button" className="text-link" disabled={disabled} onClick={()=>setExpanded(true)} aria-label={'Đổi đơn vị '+label}>Đổi đơn vị</button>:
      units.isError?<span role="alert">{units.error.message} <button type="button" className="text-link" disabled={disabled} onClick={()=>void units.refetch()}>Thử lại</button></span>:
      units.isPending?<span role="status">Đang tải đơn vị…</span>:
      <label className="field"><span className="sr-only">Đơn vị {label}</span><select value={unitId??baseUnitId??''} disabled={disabled}
        onChange={e=>{const next=units.data.find(row=>row.unitId===e.target.value);if(next)onChange(next);}}>
        {!units.data.some(row=>row.unitId===(unitId??baseUnitId))&&<option value={unitId??baseUnitId??''}>Chọn đơn vị bán</option>}
        {units.data.map(row=><option key={row.unitId} value={row.unitId}>{row.name}{row.factor>1?' × '+row.factor:''}</option>)}
      </select></label>}
  </div>;
}
