import {useEffect,useState} from 'react';
import {reauthenticate} from './reauth.js';
type Settings={enabled:boolean;lockDate:string|null;version:number};
export function PeriodLockSettings(){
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
 if(!saved)return <section><h2>Khóa sổ</h2>{error?<><p role="alert">{error}</p><button type="button" onClick={()=>void load()}>Thử lại</button></>:<p role="status">Đang tải…</p>}</section>;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return <section className="settings-card"><h2>Khóa sổ</h2><p>Không sửa hoặc hủy chứng từ trước ngày khóa, kể cả Admin. Vẫn xem, in và thu nợ, trả hàng theo ngày hôm nay.</p>
  <label><input type="checkbox" checked={enabled} disabled={saving} onChange={e=>setEnabled(e.target.checked)}/> Bật khóa sổ</label>
  <label className="field">Ngày khóa<input type="date" value={date} max={today} disabled={saving} onChange={e=>setDate(e.target.value)}/></label>
  {reauth&&<label className="field">Lý do<input value={reason} maxLength={500} required disabled={saving} onChange={e=>setReason(e.target.value)}/></label>}
  {error&&<p role="alert" className="status-error">{error}</p>}
  <p>Cấu hình đã lưu: {saved.enabled?('Bật từ '+saved.lockDate):'Tắt'}</p>
  <button type="button" className="button" disabled={saving||enabled&&!date||reauth&&!reason.trim()||enabled===saved.enabled&&date===(saved.lockDate??'')} onClick={()=>void save()}>{saving?'Đang lưu…':'Lưu khóa sổ'}</button>
 </section>;
}
