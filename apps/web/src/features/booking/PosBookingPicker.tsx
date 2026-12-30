import * as Dialog from '@radix-ui/react-dialog';
import {useState} from 'react';
import {keepPreviousData,useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ListPagination} from '../../app/ListPagination.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import {amounts,statuses,tones,when,type Booking} from './BookingDetail.js';
import {returnFocus} from '../../app/return-focus.js';

const none={q:'',customer:'',note:'',product:'',from:'',to:''};
/** Phiếu xử lý được trên trang Bán hàng: bán tại quầy chỉ Admin, giao hàng theo quyền vận đơn. */
export const canProcess=(booking:Booking,admin:boolean)=>!!booking.version&&(!!booking.canConvertDelivery||admin&&!!booking.canConvert);

/** Hộp chọn phiếu đặt đang mở để lập hóa đơn. */
export function PosBookingPicker({admin,canViewCustomers,close,pick}:{admin:boolean;canViewCustomers:boolean;close:()=>void;pick:(booking:Booking,warehouses:{id:string;name:string}[])=>void}) {
  const [draft,setDraft]=useState(none),[applied,setApplied]=useState(none),[page,setPage]=useState(1);
  const wrong=!!draft.from&&!!draft.to&&draft.from>draft.to;
  const list=useQuery({queryKey:['bookings','pos-picker',applied,page],gcTime:0,placeholderData:keepPreviousData,queryFn:async({signal})=>{
    const terms=Object.fromEntries(Object.entries(applied).filter(([,value])=>value.trim()).map(([key,value])=>[key,value.trim()])) as Partial<typeof none>;
    const r=await api.GET('/api/v1/bookings',{signal,params:{query:{...terms,status:['OPEN'],page,pageSize:'10'}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được phiếu đặt.');
    return r.data;
  }});
  const fields=[['q','Theo mã đặt hàng'],...(canViewCustomers?[['customer','Theo khách hàng'] as const]:[]),['note','Theo ghi chú'],['product','Theo mã, tên hàng']] as const;
  const items=list.data?.items??[];
  return <Dialog.Root open onOpenChange={open=>{if(!open)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content {...returnFocus} className="dialog-content pos-picker" aria-describedby={undefined}>
      <Dialog.Title>Xử lý đặt hàng</Dialog.Title>
      <div className="pos-picker-body">
        <form className="pos-picker-find" onSubmit={event=>{event.preventDefault();event.stopPropagation();if(!wrong){setApplied(draft);setPage(1);}}}>
          <strong>Tìm kiếm</strong>
          {fields.map(([key,label])=><input key={key} type="search" aria-label={label} placeholder={label} maxLength={100} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>)}
          <strong>Thời gian</strong>
          <label>Từ ngày<input type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
          <label>Đến ngày<input type="date" value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
          {wrong&&<p role="alert" className="field-error">Từ ngày phải trước đến ngày.</p>}
          <button type="submit" className="button" disabled={wrong}>Tìm kiếm</button>
        </form>
        <div className="pos-picker-list">
          {list.isPending?<p role="status" className="work-state">Đang tải phiếu đặt…</p>:list.isError?<p role="alert" className="work-state">{list.error.message} <button type="button" className="text-link" onClick={()=>void list.refetch()}>Thử lại</button></p>:<>
            <div className="work-inset" role="region" tabIndex={0} aria-label="Phiếu đặt đang mở"><table className="work-table" data-cards="">
              <thead><tr><th scope="col">Mã đặt hàng</th><th scope="col">Thời gian</th><th scope="col">Khách hàng</th><th scope="col" className="numeric">Tổng cộng</th><th scope="col">Trạng thái</th><th scope="col">Ghi chú</th><th scope="col"><span className="sr-only">Chọn</span></th></tr></thead>
              <tbody>{items.map(b=><tr key={b.id}><td className="work-code work-lead" data-label="Mã đặt hàng">{b.code}</td><td data-label="Thời gian">{when(b.bookedAt??b.createdAt)}</td>
                <td className="work-text" data-label="Khách hàng">{b.customer===null?'Khách lẻ':canViewCustomers&&b.customer?b.customer.name:'Khách được ẩn'}</td><td className="numeric" data-label="Tổng cộng">{formatVnd(String(amounts(b).net))}</td>
                <td data-label="Trạng thái"><span className="work-badge" data-tone={tones[b.status]}>{statuses[b.status]}</span></td><td className="work-text" data-label="Ghi chú">{b.note||'—'}</td>
                <td><button type="button" className="button secondary" aria-label={'Chọn '+b.code} disabled={!canProcess(b,admin)} title={canProcess(b,admin)?undefined:'Tài khoản của bạn chưa lập được hóa đơn từ phiếu này'} onClick={()=>pick(b,list.data.cashWarehouses??[])}>Chọn</button></td></tr>)}</tbody></table></div>
            {!items.length&&<p className="work-state">Không có phiếu đặt đang mở khớp điều kiện.</p>}
            <ListPagination label="Phân trang phiếu đặt đang mở" itemLabel="phiếu đặt" page={page} pageSize={10} pageSizes={[10]} total={list.data.total??0} pageCount={Math.max(1,Math.ceil((list.data.total??0)/10))} onPage={setPage} onPageSize={()=>{}}/>
          </>}
        </div>
      </div>
      <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close></div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
