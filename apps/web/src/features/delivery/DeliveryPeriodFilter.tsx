import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useSearchParams} from 'react-router';
import {api,type paths} from '@mya/api-client';
import {RangePicker} from '../../app/FilterDate.js';
import {FilterPopover} from '../../app/FilterPopover.js';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {periods,deliveryPeriod,type DeliveryPeriod} from './delivery-period.js';

export type Overview=paths['/api/v1/delivery/overview']['get']['responses'][200]['content']['application/json'];
export type DeliveryRange={period:DeliveryPeriod;from:string;to:string};
/** Ngày trong kỳ là chuỗi năm-tháng-ngày theo giờ Việt Nam; đổi cách viết, không đổi múi giờ. */
export const day=(value:string)=>value.split('-').reverse().join('/');
/** Số chưa có thì hiện gạch, không hiện 0. */
export const money=(value:string|null|undefined)=>value==null?'—':formatVnd(value);
export const whole=(value:number|undefined)=>value===undefined?'—':value.toLocaleString('vi-VN');
const time=new Intl.DateTimeFormat('vi-VN',{timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});
const clock=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'});

/** Kỳ thống kê nằm trên đường dẫn, dùng chung cho trang tổng quan và trang chi tiết. */
export function useDeliveryRange() {
  const [params,setParams]=useSearchParams();
  const selected=params.get('period')??'';
  const period:DeliveryPeriod=Object.hasOwn(periods,selected)?selected as DeliveryPeriod:params.has('from')||params.has('to')?'CUSTOM':'LAST_7';
  // Kỳ nhanh luôn tính lại theo hôm nay: link lưu từ hôm trước không được hiện số ngày cũ dưới tên "Hôm nay".
  const preset=deliveryPeriod(period==='CUSTOM'?'LAST_7':period);
  const range:DeliveryRange=period==='CUSTOM'?{period,from:params.get('from')||preset.from,to:params.get('to')||preset.to}:{period,...preset};
  const own=(value:DeliveryRange)=>value.period==='CUSTOM'?value:{period:value.period};
  return {range,params,
    /** Đường dẫn giữ nguyên kỳ đang chọn. */
    search:(extra:Record<string,string>={})=>'?'+new URLSearchParams({...own(range),...extra}),
    change(value:DeliveryRange,extra:Record<string,string>={}){setParams(new URLSearchParams({...own(value),...extra}),{replace:true});}};
}

export function useDeliveryOverview({from,to}:DeliveryRange) {
  const [last,setLast]=useState<Overview>();
  const query=useQuery({queryKey:['delivery-overview',from,to],queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/delivery/overview',{signal,params:{query:{from,to}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được thống kê.');
    return r.data;
  }});
  if(query.data&&query.data!==last)setLast(query.data);
  return {query,data:query.data??last};
}

export function DeliveryRefresh({asOf,busy,onRefresh}:{asOf:string|undefined;busy:boolean;onRefresh:()=>void}) {
  return <button type="button" className="delivery-refresh" title={asOf?'Số liệu lúc '+clock.format(new Date(asOf))+'. Bấm để tải lại.':'Tải lại'} disabled={busy} onClick={onRefresh}>
    <ListToolbarIcon name="refresh"/> <span>{busy?'Đang tải…':asOf?'Cập nhật lúc '+time.format(new Date(asOf)):'Tải lại'}</span></button>;
}

/** Danh sách kỳ có dấu chọn; "Tùy chọn" mở lịch chọn hai mốc ngay trong bảng. */
export function DeliveryPeriodFilter({value,onChange,labelledBy}:{value:DeliveryRange;onChange:(value:DeliveryRange)=>void;labelledBy?:string}) {
  const [draft,setDraft]=useState<{from:string;to:string}>();
  const valid=!!draft&&!!draft.from&&!!draft.to&&draft.from<=draft.to;
  return <FilterPopover label="Thời gian tạo đơn" labelledBy={labelledBy} value={value.period==='CUSTOM'?day(value.from)+' - '+day(value.to):periods[value.period]}
    icon={<ListToolbarIcon name="chevron"/>} onOpen={()=>setDraft(undefined)}>
    {close=>draft?<RangePicker value={draft} onChange={setDraft} valid={valid} onCancel={close} onApply={()=>{close();onChange({period:'CUSTOM',...draft});}}/>
      :<div className="delivery-options">{(Object.keys(periods) as DeliveryPeriod[]).map(key=><button key={key} type="button" aria-pressed={value.period===key} data-autofocus={value.period===key||undefined}
        onClick={()=>{if(key==='CUSTOM')setDraft({from:value.from,to:value.to});else{close();onChange({period:key,...deliveryPeriod(key)});}}}>
        {periods[key]}{value.period===key&&<ListToolbarIcon name="check"/>}</button>)}</div>}
  </FilterPopover>;
}
