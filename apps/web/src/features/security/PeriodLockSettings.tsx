import {useEffect,useRef,useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {reauthenticate} from './reauth.js';
type Settings={enabled:boolean;lockDate:string|null;version:number};
const day=(value:string|null)=>value?value.split('-').reverse().join('/'):'';
export function PeriodLockSettings(){
 const [asking,setAsking]=useState(false),saveButton=useRef<HTMLButtonElement|null>(null);
 const [saved,setSaved]=useState<Settings|null>(null),[enabled,setEnabled]=useState(false),[date,setDate]=useState(''),[reason,setReason]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const load=async()=>{
  try{const r=await fetch('/api/v1/settings/period-lock',{cache:'no-store'});if(!r.ok)throw new Error('Không tải được cấu hình khóa sổ.');
   const s=await r.json() as Settings;setSaved(s);setDate(s.lockDate??'');setEnabled(s.enabled);setReason('');setError('');
  }catch(e){setError((e as Error).message);}
 };
 useEffect(()=>{void load();},[]);
 const reauth=!!saved?.enabled&&(!enabled||!!saved.lockDate&&!!date&&date<saved.lockDate);
 const save=async()=>{
  setAsking(false);if(!saved||saving)return;setSaving(true);setError('');
  try{
   const proof=reauth?await reauthenticate('security:lock'):null;
   const res=await fetch('/api/v1/settings/period-lock',{method:'PATCH',credentials:'same-origin',headers:{'content-type':'application/json',...(proof?{'x-mya-reauth':proof}:{})},body:JSON.stringify({enabled,lockDate:date||null,expectedVersion:saved.version,reason:reason.trim()||undefined})});
   if(!res.ok){const p=await res.json().catch(()=>({}));throw new Error(typeof p.detail==='string'?p.detail:'Không lưu được khóa sổ.');}
   const next=await res.json() as Settings;setSaved(next);setEnabled(next.enabled);setDate(next.lockDate??'');setReason('');
  }catch(e){setError((e as Error).message);setEnabled(saved.enabled);setDate(saved.lockDate??'');setReason('');}finally{setSaving(false);}
 };
 if(!saved)return <section><h2>Khóa sổ</h2>{error?<><p role="alert">{error}</p><button type="button" onClick={()=>void load()}>Thử lại</button></>:<p role="status">Đang tải…</p>}</section>;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <section><h2>Khóa sổ</h2><p className="settings-note">Không sửa hoặc hủy chứng từ trước ngày khóa, kể cả Admin. Vẫn xem, in và thu nợ, trả hàng theo ngày hôm nay. Phiếu nháp cũ chỉ có thể hủy.</p>
  <label><input type="checkbox" checked={enabled} disabled={saving} onChange={e=>setEnabled(e.target.checked)}/> Bật khóa sổ</label>
  <label className="field">Ngày khóa<input type="date" value={date} max={today} disabled={saving} onChange={e=>setDate(e.target.value)}/></label>
  {reauth&&<label className="field">Lý do<input value={reason} maxLength={500} required disabled={saving} onChange={e=>setReason(e.target.value)}/></label>}
  {error&&<p role="alert" className="status-error">{error}</p>}
  <p>Cấu hình đã lưu: {saved.enabled?'Khóa chứng từ trước ngày '+day(saved.lockDate):'Tắt'}</p>
  <button ref={saveButton} type="button" className="button" disabled={saving||enabled&&!date||reauth&&!reason.trim()||enabled===saved.enabled&&date===(saved.lockDate??'')} onClick={()=>setAsking(true)}>{saving?'Đang lưu…':'Lưu khóa sổ'}</button>
  <Dialog.Root open={asking} onOpenChange={setAsking}>
   <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content" onCloseAutoFocus={event=>{event.preventDefault();saveButton.current?.focus();}}>
    <Dialog.Title>{enabled?'Khóa chứng từ trước ngày '+day(date)+'?':'Tắt khóa sổ?'}</Dialog.Title>
    <Dialog.Description>{enabled
     ?'Không ai sửa hoặc hủy được chứng từ trước ngày '+day(date)+', kể cả Admin.'+(reauth?' Chứng từ từ ngày này đến trước '+day(saved.lockDate)+' sẽ sửa được trở lại.':'')
     :'Chứng từ cũ sẽ sửa và hủy được trở lại, có thể làm thay đổi số liệu đã chốt.'}{reauth?' Bạn cần nhập lại mật khẩu để tiếp tục.':''}</Dialog.Description>
    <div className="dialog-foot">
     <Dialog.Close asChild><button type="button" className="button secondary">Quay lại</button></Dialog.Close>
     <button type="button" className={enabled?'button':'button danger'} onClick={()=>void save()}>{enabled?'Khóa sổ':'Tắt khóa sổ'}</button>
    </div>
   </Dialog.Content></Dialog.Portal>
  </Dialog.Root>
 </section>;
}
