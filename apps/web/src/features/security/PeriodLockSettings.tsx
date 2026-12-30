import {useEffect,useRef,useState} from 'react';
import {ConfirmDialog} from './ConfirmDialog.js';
import {SettingsCard,SettingsRow} from '../attributes/SettingsRows.js';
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
  if(!saved||saving)return;setSaving(true);setError('');
  try{
   const proof=reauth?await reauthenticate('security:lock'):null;
   const res=await fetch('/api/v1/settings/period-lock',{method:'PATCH',credentials:'same-origin',headers:{'content-type':'application/json',...(proof?{'x-mya-reauth':proof}:{})},body:JSON.stringify({enabled,lockDate:date||null,expectedVersion:saved.version,reason:reason.trim()||undefined})});
   if(!res.ok){const p=await res.json().catch(()=>({}));throw new Error(typeof p.detail==='string'?p.detail:'Không lưu được khóa sổ.');}
   const next=await res.json() as Settings;setSaved(next);setEnabled(next.enabled);setDate(next.lockDate??'');setReason('');
  }catch(e){setError((e as Error).message);setEnabled(saved.enabled);setDate(saved.lockDate??'');setReason('');}finally{setSaving(false);}
 };
 if(!saved)return <SettingsCard id="khoa-so" titleId="period-lock-title" title="Khóa sổ"><div className="settings-card-body">
  {error?<div className="security-alert"><p role="alert">{error}</p><button type="button" className="button secondary" onClick={()=>void load()}>Thử lại</button></div>:<p role="status">Đang tải…</p>}</div></SettingsCard>;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const futureDate=!!date&&date>today;
 return <SettingsCard id="khoa-so" titleId="period-lock-title" title="Khóa sổ"
  note="Không ai sửa hoặc hủy được chứng từ trước ngày khóa, kể cả Admin; phiếu nháp cũ chỉ có thể hủy. Vẫn xem, in, thu nợ và trả hàng theo ngày hôm nay."
  end={<span className="work-badge" data-tone={saved.enabled?'info':undefined}>{saved.enabled?'Khóa trước ngày '+day(saved.lockDate):'Đang tắt'}</span>}>
  <SettingsRow name="Bật khóa sổ" field="period-lock-on"><input id="period-lock-on" className="settings-switch" type="checkbox" checked={enabled} disabled={saving} onChange={e=>setEnabled(e.target.checked)}/></SettingsRow>
  <SettingsRow name="Ngày khóa" field="period-lock-date" note={futureDate&&<span role="alert" className="status-error">Chọn ngày khóa không vượt quá hôm nay.</span>}><input id="period-lock-date" className="settings-input" type="date" value={date} max={today} disabled={saving} onChange={e=>setDate(e.target.value)}/></SettingsRow>
  {reauth&&<SettingsRow name="Lý do" field="period-lock-reason"><input id="period-lock-reason" className="settings-input" data-wide="" value={reason} maxLength={500} required disabled={saving} onChange={e=>setReason(e.target.value)}/></SettingsRow>}
  {error&&<p role="alert" className="status-error settings-card-body">{error}</p>}
  <div className="settings-card-foot"><button ref={saveButton} type="button" className="button" disabled={saving||futureDate||enabled&&!date||reauth&&!reason.trim()||enabled===saved.enabled&&date===(saved.lockDate??'')} onClick={()=>setAsking(true)}>{saving?'Đang lưu…':'Lưu khóa sổ'}</button></div>
  <ConfirmDialog open={asking} title={enabled?'Khóa chứng từ trước ngày '+day(date)+'?':'Tắt khóa sổ?'} confirm={enabled?'Khóa sổ':'Tắt khóa sổ'}
   danger={!enabled} returnTo={saveButton} onConfirm={()=>void save()} onClose={()=>setAsking(false)}>{enabled
    ?'Không ai sửa hoặc hủy được chứng từ trước ngày '+day(date)+', kể cả Admin.'+(reauth?' Chứng từ từ ngày này đến trước '+day(saved.lockDate)+' sẽ sửa được trở lại.':'')
    :'Chứng từ cũ sẽ sửa và hủy được trở lại, có thể làm thay đổi số liệu đã chốt.'}{reauth?' Bạn cần nhập lại mật khẩu để tiếp tục.':''}</ConfirmDialog>
 </SettingsCard>;
}
