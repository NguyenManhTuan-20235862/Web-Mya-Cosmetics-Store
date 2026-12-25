import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';

export type RecipientFields={recipient:string;phone:string;address:string};
export type DeliveryCustomer={id:string;name:string};
/** Địa chỉ đã chọn trên phiếu đặt, giữ nguyên như lúc lập phiếu. */
export type BookingAddress={id:string;recipient:string;phone:string;addressLine:string;ward:string;province:string};
type Area={provinceCode:string;wardCode:string};

// Hồ sơ cho phép xuống dòng, ô nhập và máy chủ thì không.
const clean=(value:string|null|undefined)=>(value??'').replace(/\p{Cc}+/gu,' ').trim();
const full=(a:{addressLine:string;ward:string|null;province:string|null})=>[a.addressLine,a.ward,a.province].map(clean).filter(Boolean).join(', ');
const none:RecipientFields={recipient:'',phone:'',address:''};

/**
 * Người nhận của đơn giao: lấy từ địa chỉ trên phiếu đặt, địa chỉ mặc định của khách, hoặc tên và số của khách.
 * Phần gõ tay chỉ nằm trong đơn này và mất khi đổi khách hoặc đổi địa chỉ.
 */
export function useRecipient({customer,canReadContact,fixed,bookingAddress,fromBooking}:{customer?:DeliveryCustomer|undefined;canReadContact:boolean;
  fixed?:RecipientFields|undefined;bookingAddress?:BookingAddress|undefined;fromBooking:boolean}) {
  const owner=customer?.id??'';
  // `picked` chưa có thì dùng địa chỉ mặc định; '' là nhập tay.
  const start={owner,picked:undefined as string|undefined,typed:{} as Partial<RecipientFields>};
  const [draft,setDraft]=useState(start);
  const own=draft.owner===owner?draft:start;
  if(own!==draft)setDraft(own);

  const saved=useQuery({queryKey:['delivery-recipient',owner],enabled:!!owner&&canReadContact&&!fixed,retry:false,gcTime:0,staleTime:Infinity,
    queryFn:async({signal})=>{
      const params={path:{id:owner}};
      const [addresses,profile]=await Promise.all([api.GET('/api/v1/customers/{id}/addresses',{params,signal}),api.GET('/api/v1/customers/{id}',{params,signal})]);
      if(!addresses.data||!profile.data)throw new Error('Không tải được địa chỉ đã lưu của khách.');
      return {addresses:addresses.data.items.filter(a=>a.purpose==='SHIPPING'&&a.active),phone:'primaryPhone' in profile.data?profile.data.primaryPhone:null};
    }});
  const loading=saved.isEnabled&&saved.isFetching;
  const addresses=saved.data?.addresses??[];
  const automatic=fromBooking?undefined:addresses.find(a=>a.isDefault);
  const chosen=bookingAddress?undefined:own.picked===undefined?automatic:addresses.find(a=>a.id===own.picked);

  let filled=none,area:Area|undefined;
  const areaOf=(a:{provinceCode:string|null;wardCode:string|null}|undefined)=>a?.provinceCode&&a.wardCode?{provinceCode:a.provinceCode,wardCode:a.wardCode}:undefined;
  if(fixed)filled=fixed;
  else if(bookingAddress) {
    filled={recipient:clean(bookingAddress.recipient),phone:clean(bookingAddress.phone),address:full(bookingAddress)};
    // Phiếu chỉ lưu tên khu vực. Chỉ lấy mã khi địa chỉ trong hồ sơ vẫn đúng như trên phiếu.
    area=areaOf(addresses.find(a=>a.id===bookingAddress.id&&full(a)===filled.address));
  }else if(customer&&!loading) {
    filled=chosen?{recipient:clean(chosen.recipient),phone:clean(chosen.phone),address:full(chosen)}
      :{recipient:clean(customer.name),phone:clean(saved.data?.phone),address:''};
    area=areaOf(chosen);
  }
  const fields:RecipientFields=fixed??{...filled,...own.typed};
  if(fields.address.trim()!==filled.address)area=undefined;
  return {
    fields,area,loading,error:saved.isEnabled&&!saved.isFetching?saved.error:null,retry:()=>void saved.refetch(),
    // Một địa chỉ mặc định thì đã điền sẵn; từ hai địa chỉ, hoặc chưa có mặc định, mới cần chọn.
    options:bookingAddress||addresses.length===1&&automatic?[]:addresses,
    chosenId:chosen?.id??'',
    choose:(id:string)=>setDraft({owner,picked:id,typed:{}}),
    // Gõ tay thì chốt luôn nguồn đang dùng, để lần tải lại sau không đổi các ô còn lại.
    type:(key:keyof RecipientFields,value:string)=>setDraft({owner,picked:chosen?.id??'',typed:{...own.typed,[key]:value}}),
    clear:()=>setDraft(start),
  };
}
