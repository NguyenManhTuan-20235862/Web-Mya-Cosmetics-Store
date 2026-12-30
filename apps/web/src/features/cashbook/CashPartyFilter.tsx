import {useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {FilterPopover} from '../../app/FilterPopover.js';

export type CashParty={id:string;name:string};
/** Lọc theo người trong danh bạ thu chi. Tên gõ tay hoặc khách, nhà cung cấp trên chứng từ không có trong danh bạ này. */
export function CashPartyFilter({value,onChange}:{value:CashParty|undefined;onChange:(party:CashParty|undefined)=>void}) {
  const label=useId(),[q,setQ]=useState(''),[open,setOpen]=useState(false);
  const list=useQuery({queryKey:['cashbook','other-parties',q],enabled:open,queryFn:async()=>{
    const r=await api.GET('/api/v1/cashbook/other-parties',{params:{query:{q}}});
    if(!r.data)throw new Error(r.error?.detail??'Không tải được danh bạ.');
    return r.data.items;
  }});
  return <div className="catalog-filter"><div className="catalog-heading"><span id={label}>Người nộp/nhận</span>
    {value&&<button type="button" aria-label="Bỏ lọc người nộp/nhận" onClick={()=>onChange(undefined)}>Bỏ chọn</button>}</div>
    <FilterPopover label="Người nộp/nhận" labelledBy={label} placeholder="Tìm trong danh bạ" value={value?.name} onOpen={()=>{setQ('');setOpen(true);}}>
      {close=><div className="catalog-panel"><input type="search" data-autofocus aria-label="Tìm người nộp/nhận" placeholder="Tên, điện thoại hoặc mã" maxLength={150} value={q} onChange={e=>setQ(e.target.value)}/>
        <div className="cash-party-options">{list.isPending?<p role="status">Đang tải danh bạ…</p>:list.error?<p role="alert">{list.error.message}</p>:
          list.data?.length?list.data.map(party=><button key={party.id} type="button" aria-pressed={party.id===value?.id} onClick={()=>{close();onChange({id:party.id,name:party.name});}}>{party.name}{party.phone&&<span className="work-hint">{party.phone}</span>}</button>)
          :<p>Không có người phù hợp trong danh bạ.</p>}</div></div>}
    </FilterPopover></div>;
}
