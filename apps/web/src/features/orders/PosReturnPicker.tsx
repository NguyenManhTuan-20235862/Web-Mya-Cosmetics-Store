import * as Dialog from '@radix-ui/react-dialog';
import {useState} from 'react';
import {keepPreviousData,useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ListPagination} from '../../app/ListPagination.js';
import {formatVnd} from '../cashbook/cashbook-request.js';
import type {ReturnSource} from './PosReturn.js';
import { dateTimeVn } from '../../shared/date-time.js';
import { returnFocus } from '../../app/return-focus.js';

const none={code:'',customer:'',product:'',from:'',to:''};
const stamp=dateTimeVn;

/** Hộp chọn hóa đơn gốc để lập phiếu trả; Admin có thêm lối trả nhanh không cần hóa đơn. */
export function PosReturnPicker({admin,canDelivery,close,pick}:{admin:boolean;/** Được xem vận đơn thì chọn được cả hóa đơn giao hàng. */canDelivery:boolean;close:()=>void;pick:(source:ReturnSource|'quick')=>void}) {
  const [draft,setDraft]=useState(none),[applied,setApplied]=useState(none),[page,setPage]=useState(1);
  const wrong=!!draft.from&&!!draft.to&&draft.from>draft.to;
  const list=useQuery({queryKey:['invoices','return-picker',canDelivery,applied,page],gcTime:0,placeholderData:keepPreviousData,queryFn:async({signal})=>{
    const terms=Object.fromEntries(Object.entries(applied).filter(([,value])=>value.trim()).map(([key,value])=>[key,value.trim()])) as Partial<typeof none>;
    const r=await api.GET('/api/v1/invoices',{signal,params:{query:{...terms,statuses:['COMPLETED'],...(!canDelivery&&{sourceKind:'POS' as const}),page,pageSize:10}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được hóa đơn.');
    return r.data;
  }});
  const items=list.data?.items??[];
  return <Dialog.Root open onOpenChange={open=>{if(!open)close();}}><Dialog.Portal><Dialog.Overlay className="dialog-overlay"/>
    <Dialog.Content {...returnFocus} className="dialog-content pos-picker" aria-describedby={undefined}>
      <Dialog.Title>Chọn hóa đơn trả hàng</Dialog.Title>
      <div className="pos-picker-body">
        <form className="pos-picker-find" onSubmit={event=>{event.preventDefault();event.stopPropagation();if(!wrong){setApplied(draft);setPage(1);}}}>
          <strong>Tìm kiếm</strong>
          {([['code','Theo mã hóa đơn'],['customer','Theo mã, tên khách hàng'],['product','Theo mã, tên hàng']] as const).map(([key,label])=><input key={key} type="search" aria-label={label} placeholder={label} maxLength={100}
            value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>)}
          <strong>Thời gian</strong>
          <label>Từ ngày<input type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label>
          <label>Đến ngày<input type="date" value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label>
          {wrong&&<p role="alert" className="field-error">Từ ngày phải trước đến ngày.</p>}
          <button type="submit" className="button secondary" disabled={wrong}>Tìm kiếm</button>
        </form>
        <div className="pos-picker-list">
          {list.isPending?<p role="status" className="work-state">Đang tải hóa đơn…</p>:list.isError?<p role="alert" className="work-state">{list.error.message} <button type="button" className="text-link" onClick={()=>void list.refetch()}>Thử lại</button></p>:<>
            <div className="work-inset" role="region" tabIndex={0} aria-label="Hóa đơn có thể trả"><table className="work-table" data-cards="">
              <thead><tr><th scope="col">Mã hóa đơn</th><th scope="col">Thời gian</th><th scope="col">Người bán</th><th scope="col">Khách hàng</th><th scope="col" className="numeric">Tổng cộng</th><th scope="col"><span className="sr-only">Chọn</span></th></tr></thead>
              <tbody>{items.map(x=><tr key={x.id}><td className="work-code work-lead" data-label="Mã hóa đơn">{x.code}{x.sourceKind==='DELIVERY'&&<span className="work-hint">Giao hàng</span>}</td><td data-label="Thời gian">{stamp.format(new Date(x.completedAt))}</td>
                <td className="work-text" data-label="Người bán">{x.sellerName??'—'}</td><td className="work-text" data-label="Khách hàng">{x.customerName??'Khách lẻ'}</td><td className="numeric" data-label="Tổng cộng">{formatVnd(x.totalVnd)}</td>
                <td><button type="button" className="button secondary" aria-label={'Chọn '+x.code} onClick={()=>pick({id:x.id,kind:x.sourceKind})}>Chọn</button></td></tr>)}</tbody></table></div>
            {!items.length&&<p className="work-state">Không có hóa đơn hoàn thành khớp điều kiện.</p>}
            <ListPagination label="Phân trang hóa đơn có thể trả" itemLabel="hóa đơn" page={page} pageSize={10} pageSizes={[10]} total={list.data.total} pageCount={Math.max(1,Math.ceil(list.data.total/10))} onPage={setPage} onPageSize={()=>{}}/>
          </>}
        </div>
      </div>
      <div className="dialog-foot"><Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        {admin&&<button type="button" className="button" title="Trả hàng khi khách không còn hóa đơn" onClick={()=>pick('quick')}>Trả nhanh</button>}</div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
