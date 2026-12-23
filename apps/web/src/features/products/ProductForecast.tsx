import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import type {ForecastPreset,ProductCatalog,StockForecast} from './product-catalog.js';

const labels:Record<NonNullable<ForecastPreset>,string>={
  all:'Tất cả',tomorrow:'Ngày mai','day-after-tomorrow':'Ngày kia','next-3-days':'3 ngày tới','next-5-days':'5 ngày tới','next-7-days':'7 ngày tới',
  'this-week':'Tuần này','next-week':'Tuần sau','next-2-weeks':'2 tuần tới','this-month':'Tháng này','next-month':'Tháng sau','next-30-days':'30 ngày tới',
  'next-2-months':'2 tháng tới','next-3-months':'3 tháng tới',custom:'Khoảng ngày',
};
export function readForecastPreset(value:string|null):NonNullable<ForecastPreset>{return value&&Object.hasOwn(labels,value)?value as NonNullable<ForecastPreset>:'all';}
export function validForecastRange(from:string,to:string){
  const valid=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!d.startsWith('0000')&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  return valid(from)&&valid(to)&&from<=to;
}
export function forecastLabel(forecast?:StockForecast){
  if(!forecast||forecast.kind==='unknown')return 'N/A';
  const date=forecast.date?.split('-').reverse().join('/');
  return date ? `${date} (${forecast.days} ngày)` : `${forecast.days} ngày`;
}
export function ForecastFilter({preset,from,to,onChange}:{preset:NonNullable<ForecastPreset>;from:string;to:string;onChange:(preset:NonNullable<ForecastPreset>,from:string,to:string)=>void}){
  const [draft,setDraft]=useState({from,to});
  return <fieldset><legend>Dự kiến hết hàng</legend><select aria-label="Dự kiến hết hàng" value={preset} onChange={event=>{const next=readForecastPreset(event.target.value);setDraft({from:'',to:''});onChange(next,'','');}}>
    {Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
  </select>{preset==='custom' && <div><label>Từ ngày dự kiến<input type="date" value={draft.from} onChange={event=>setDraft({...draft,from:event.target.value})} /></label>
    <label>Đến ngày dự kiến<input type="date" value={draft.to} onChange={event=>setDraft({...draft,to:event.target.value})} /></label>
    <button className="button secondary" type="button" disabled={!validForecastRange(draft.from,draft.to)} onClick={()=>onChange('custom',draft.from,draft.to)}>Áp dụng</button></div>}</fieldset>;
}
export function ForecastPreview({catalog,productId}:{catalog:ProductCatalog;productId:string}){
  const result=useQuery({queryKey:['product-forecast',productId],enabled:!!catalog.readForecast,queryFn:({signal})=>catalog.readForecast!(productId,signal)});
  if(!catalog.readForecast)return null;
  const reason=result.data?.kind==='unknown'?({'stock-unavailable':'Chưa có dữ liệu tồn thực tế','history-incomplete':'Chưa xác minh đủ 30 ngày bán/trả','no-net-sales':'Không có lượng bán ròng dương'}[result.data.reason]):null;
  return <p className="dialog-description">Dự kiến hết hàng: {result.isPending?'Đang tải…':result.isError?'Không tải được':forecastLabel(result.data)}{reason&&` · ${reason}`}. Tính theo 30 ngày hoàn chỉnh gần nhất.</p>;
}
