import {useRef,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api} from '@mya/api-client';
import {ListToolbarIcon} from '../../app/ListToolbarIcon.js';
import {WorkRetry} from '../../app/WorkSearch.js';
import {batchLimit,refreshShipments,useAssignees,useShipmentBatch} from './shipment-batch.js';
import {labels,needsReason,type ShipmentState} from './shipment-states.js';
import {ShipmentPopup} from './ShipmentPopup.js';
import type {Detail} from './Shipments.js';

const title='Cập nhật thông tin giao hàng';
/** Mỗi dòng gửi riêng: phân công trước, đổi trạng thái sau. `version` tăng theo từng lệnh đã ghi. */
type Row={s:Detail;version:number;savedAssignee:string;assignee:string;to:ShipmentState|'';reason:string;error:string;done:boolean};
const changed=(r:Row)=>!r.done&&(r.assignee!==r.savedAssignee||!!r.to);

export function ShipmentBulk({ids,admin,close}:{ids:readonly string[];admin:boolean;close:()=>void}) {
  const batch=useShipmentBatch(ids);
  if(batch.data)return <BulkForm shipments={batch.data} admin={admin} close={close}/>;
  return <ShipmentPopup title={title} close={close}>
    {ids.length>batchLimit?<p role="alert">Mỗi lần cập nhật tối đa {batchLimit} vận đơn. Bạn đang chọn {ids.length}.</p>
      :batch.error?<WorkRetry onRetry={()=>void batch.refetch()}>{batch.error.message}</WorkRetry>:<p role="status">Đang tải vận đơn đã chọn…</p>}
    <div className="dialog-foot"><button type="button" className="button secondary" onClick={close}>Đóng</button></div>
  </ShipmentPopup>;
}
function BulkForm({shipments,admin,close}:{shipments:Detail[];admin:boolean;close:()=>void}) {
  const cache=useQueryClient(),keys=useRef(new Map<string,string>()),busy=useRef(false);
  const [rows,setRows]=useState<Row[]>(()=>shipments.map(s=>({s,version:s.version,savedAssignee:s.assigneeId??'',assignee:s.assigneeId??'',to:'',reason:'',error:'',done:false})));
  const [confirmed,confirm]=useState(false),[running,run]=useState(false);
  const people=useAssignees('',admin),names=new Map(people.data?.items.map(p=>[p.id,(p.code?p.code+' · ':'')+p.name]));
  const work=rows.filter(changed),done=rows.filter(r=>r.done).length,moving=work.some(r=>r.to);
  const valid=work.length>0&&work.every(r=>!needsReason(r.to)||!!r.reason.trim())&&(!moving||confirmed);
  const steps=[...new Set(rows.flatMap(r=>r.done?[]:r.s.allowed))];
  function edit(next:(row:Row)=>Partial<Row>) {setRows(all=>all.map(r=>r.done?r:{...r,...next(r),error:''}));confirm(false);}
  const editOne=(id:string,part:Partial<Row>)=>edit(r=>r.s.id===id?part:{});
  // Gửi lại cùng nội dung sau lỗi mạng phải dùng cùng mã yêu cầu để máy chủ không ghi hai lần.
  function requestId(signature:string) {
    const key=keys.current.get(signature)??crypto.randomUUID();
    keys.current.set(signature,key);
    return key;
  }
  async function saveRow(row:Row):Promise<Row> {
    let next=row;
    const path={id:row.s.id};
    try{
      if(row.assignee!==row.savedAssignee) {
        const assigneeId=row.assignee||null;
        const r=await api.POST('/api/v1/shipments/{id}/assignment',{params:{path},body:{requestId:requestId(JSON.stringify([row.s.id,row.version,'assignee',assigneeId])),expectedVersion:row.version,assigneeId}});
        if(!r.data)throw new Error(r.error?.detail??'Chưa rõ kết quả phân công. Hãy bấm Lưu lại.');
        next={...next,version:r.data.version,savedAssignee:row.assignee};
      }
      if(row.to) {
        const reason=row.reason.trim();
        const r=await api.POST('/api/v1/shipments/{id}/transitions',{params:{path},body:{requestId:requestId(JSON.stringify([row.s.id,next.version,row.to,reason])),expectedVersion:next.version,confirmed:true,to:row.to,...(reason&&{reason})}});
        if(!r.data)throw new Error(r.error?.detail??'Chưa rõ kết quả đổi trạng thái. Hãy bấm Lưu lại.');
      }
      return {...next,error:'',done:true};
    }catch(e){return {...next,error:e instanceof TypeError||!(e instanceof Error)?'Chưa rõ kết quả. Hãy bấm Lưu lại.':e.message};}
  }
  async function submit() {
    if(busy.current||!valid)return;
    busy.current=true;run(true);
    for(const row of work) {
      const saved=await saveRow(row);
      setRows(all=>all.map(r=>r.s.id===row.s.id?saved:r));
    }
    await refreshShipments(cache);
    busy.current=false;run(false);
  }
  const failed=rows.filter(r=>r.error).length;
  return <ShipmentPopup title={title} size="dialog-table" close={()=>{if(!busy.current)close();}}>
    <fieldset className="shipment-popup-body" disabled={running}>
      <div className="work-fields" role="group" aria-label="Áp dụng cho các dòng">
        {admin&&<label className="field">Người giao cho tất cả<select value="" onChange={e=>{const assignee=e.target.value==='none'?'':e.target.value;edit(r=>r.s.invoiceStatus==='PROCESSING'?{assignee}:{});}}>
          <option value="" disabled>Chọn người giao</option><option value="none">Chưa phân công</option>{[...names].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
        <label className="field">Trạng thái cho tất cả<select value="" onChange={e=>{const to=e.target.value as ShipmentState;edit(r=>r.s.allowed.includes(to)?{to}:{});}}>
          <option value="" disabled>{steps.length?'Chọn trạng thái':'Không còn bước tiếp theo'}</option>{steps.map(to=><option key={to} value={to}>{labels[to]}</option>)}</select></label>
      </div>
      {people.error&&<p role="alert">{people.error.message} <button type="button" className="text-link" onClick={()=>void people.refetch()}>Thử lại</button></p>}
      {people.data?.truncated&&<p className="work-hint">Hiện 100 nhân viên đầu tiên. Người khác thì phân công trong chi tiết vận đơn.</p>}
      <div className="work-inset" tabIndex={0} role="region" aria-label="Vận đơn cập nhật"><table className="work-table shipment-bulk" data-cards="">
        <thead><tr><th scope="col"><span className="sr-only">Bỏ dòng</span></th><th scope="col">Mã hóa đơn</th><th scope="col">Mã vận đơn</th><th scope="col">Khách hàng</th>{admin&&<th scope="col">Người giao</th>}<th scope="col">Trạng thái giao</th><th scope="col">Lý do</th></tr></thead>
        <tbody>{rows.map(r=>{const s=r.s;return <tr key={s.id} data-done={r.done||undefined}>
          <td className="shipment-bulk-remove">{r.done?<ListToolbarIcon name="check"/>:<button type="button" className="cod-remove" aria-label={'Bỏ '+s.code} title={'Bỏ '+s.code} onClick={()=>setRows(rows.filter(x=>x!==r))}><ListToolbarIcon name="trash"/></button>}</td>
          <td className="work-code" data-label="Mã hóa đơn">{s.invoiceCode}</td><td className="work-code work-lead">{s.code}</td><td className="work-text" data-label="Khách hàng">{s.customerName}</td>
          {admin&&<td data-label="Người giao">{s.invoiceStatus!=='PROCESSING'||r.done?names.get(r.assignee)??s.assigneeName??'—':<select aria-label={'Người giao '+s.code} value={r.assignee} onChange={e=>editOne(s.id,{assignee:e.target.value})}>
            <option value="">Chưa phân công</option>{r.assignee&&!names.has(r.assignee)&&<option value={r.assignee}>{s.assigneeName}</option>}
            {[...names].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>}</td>}
          <td data-label="Trạng thái giao">{!s.allowed.length||r.done?labels[r.to||s.state]:<select aria-label={'Trạng thái giao '+s.code} value={r.to} onChange={e=>editOne(s.id,{to:e.target.value as ShipmentState|''})}>
            <option value="">{labels[s.state]}</option>{s.allowed.map(to=><option key={to} value={to}>→ {labels[to]}</option>)}</select>}
            {r.error&&<small role="alert" className="field-error">{r.error}</small>}</td>
          <td data-label="Lý do">{r.done?r.reason||'—':r.to?<input aria-label={'Lý do '+s.code} required={needsReason(r.to)} placeholder={needsReason(r.to)?'Bắt buộc':'Không bắt buộc'} maxLength={500} value={r.reason} onChange={e=>editOne(s.id,{reason:e.target.value})}/>:'—'}</td>
        </tr>;})}</tbody></table></div>
      {work.some(r=>r.to==='PICKED_UP')&&<p>Chuyển sang Đã lấy hàng sẽ xuất kho. Chỉ xác nhận khi đã bàn giao hàng thực tế.</p>}
      {rows.some(r=>r.s.state==='RETURNING')&&<p className="work-hint">Nhận hàng chuyển hoàn phải kiểm từng dòng nên làm trong chi tiết vận đơn.</p>}
      {moving&&<label className="work-choice"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/> Xác nhận đổi trạng thái {work.filter(r=>r.to).length} vận đơn</label>}
    </fieldset>
    <div className="dialog-foot">
      {done>0&&!running&&<p role="status" className="dialog-foot-note">Đã cập nhật {done} vận đơn{failed?', '+failed+' vận đơn chưa lưu được':''}.</p>}
      <button type="button" className="button secondary" disabled={running} onClick={close}>{done?'Đóng':'Bỏ qua'}</button>
      <button type="button" className="button" disabled={!valid||running} onClick={()=>void submit()}>{running?'Đang lưu…':'Lưu'}</button></div>
  </ShipmentPopup>;
}
