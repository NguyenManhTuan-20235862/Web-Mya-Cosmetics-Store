import {useQuery,type QueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import type {Detail} from './Shipments.js';

export const batchLimit=50;
/** Đọc phiên bản mới nhất của các vận đơn đã chọn. Khóa riêng nên không đổi dưới tay khi danh sách làm mới. */
export function useShipmentBatch(ids:readonly string[]) {
  return useQuery({queryKey:['shipment-batch',ids],enabled:ids.length<=batchLimit,retry:false,gcTime:0,staleTime:Infinity,refetchOnWindowFocus:false,queryFn:async({signal})=>{
    const rows:Detail[]=[];
    for(let start=0;start<ids.length;start+=10)rows.push(...await Promise.all(ids.slice(start,start+10).map(async id=>{
      const r=await api.GET('/api/v1/shipments/{id}',{signal,params:{path:{id}}});
      if(!r.data)throw new Error(r.error?.detail??'Không tải được vận đơn đã chọn.');
      return r.data;
    })));
    return rows;
  }});
}
export function useAssignees(q:string,enabled:boolean) {
  return useQuery({queryKey:['shipment-assignees',q],enabled,queryFn:async({signal})=>{
    const r=await api.GET('/api/v1/shipment-assignees',{signal,params:{query:{q}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được nhân viên.');
    return r.data;
  }});
}
export const refreshShipments=(cache:QueryClient)=>Promise.all(['shipment','shipments','invoice','invoices','delivery-cod','delivery-overview','cashbook','bookings','customer-debt']
  .map(key=>cache.invalidateQueries({queryKey:[key]})));
