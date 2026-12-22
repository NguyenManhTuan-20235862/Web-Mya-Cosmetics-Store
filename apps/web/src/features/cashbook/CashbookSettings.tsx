import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, type components } from '@mya/api-client';
import { useCashbookRequest } from './cashbook-request.js';

export const cashbookSettingsPath = '/settings/cashbook';
type Account = components['schemas']['CashbookSettings']['accounts'][number];
type Editable = { kind: 'CASH' | 'BANK'; name: string; note: string; warehouseId: string;
  bankCode: string; bankNumber: string; holder: string; active: boolean; isDefault: boolean };
const empty = (): Editable => ({kind:'BANK',name:'',note:'',warehouseId:'',bankCode:'',bankNumber:'',holder:'',active:true,isDefault:false});

export function CashbookSettings() {
  const cache = useQueryClient();
  const requests = useCashbookRequest();
  const settings = useQuery({queryKey:['cashbook','settings'],queryFn: async () => {
    const reply = await api.GET('/api/v1/cashbook/accounts');
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không đọc được thiết lập.');
    return reply.data;
  }});
  const [form,setForm] = useState<Editable>(empty);
  const [target,setTarget] = useState<Account>();
  const [remove,setRemove] = useState(false);
  const [message,setMessage] = useState('');
  const mutate = useMutation({ mutationFn: async (isRemove: boolean) => {
    const base = {name:form.name,note:form.note};
    const extra = form.kind === 'BANK' ? {bankCode:form.bankCode,bankNumber:form.bankNumber,holder:form.holder} : {};
    const changed = { ...base,...extra,active:form.active,isDefault:form.isDefault,expectedVersion:target?.version ?? 0 };
    const reply = target
      ? isRemove
        ? await api.POST('/api/v1/cashbook/accounts/{id}/remove',{params:{path:{id:target.id}},body:{
          expectedVersion:target.version,requestId:requests.issue({remove:target.id,version:target.version})}})
        : await api.PATCH('/api/v1/cashbook/accounts/{id}',{params:{path:{id:target.id}},body:{
          ...changed,requestId:requests.issue({target:target.id,...changed})}})
      : await api.POST('/api/v1/cashbook/accounts',{body:form.kind === 'BANK'
        ? {kind:'BANK',...base,bankCode:form.bankCode,bankNumber:form.bankNumber,holder:form.holder,
          isDefault:form.isDefault,requestId:requests.issue(form)}
        : {kind:'CASH',...base,warehouseId:form.warehouseId,requestId:requests.issue(form)}});
    if (!reply.data) throw new Error(reply.error?.detail ?? 'Không lưu được quỹ.');
    return isRemove;
  }, onSuccess: async isRemove => {
    requests.finish(); setTarget(undefined);setForm(empty());setRemove(false);
    setMessage(isRemove?'Đã xóa quỹ chưa phát sinh.':'Đã lưu thiết lập quỹ.');
    await cache.invalidateQueries({queryKey:['cashbook']});
  }});
  function edit(row: Account) {
    mutate.reset();setMessage('');setRemove(false);setTarget(row);
    setForm({...row,warehouseId:row.warehouseId??'',bankCode:row.bankCode??'',bankNumber:row.bankNumber??'',holder:row.holder??''});
  }
  function save(event: FormEvent) {
    event.preventDefault();setMessage('');
    if (!mutate.isPending) mutate.mutate(remove);
  }
  return <section className="card" aria-labelledby="cashbook-settings-title">
    <h1 id="cashbook-settings-title">Thiết lập Sổ quỹ</h1>
    <Link to="/cashbook">Về Sổ quỹ</Link>
    <p>Quỹ ngân hàng là sổ nội bộ. Không kết nối hoặc kiểm tra số dư thực tại ngân hàng.</p>
    {settings.isPending && <p role="status">Đang tải quỹ…</p>}
    {settings.error && <p role="alert">{settings.error.message}</p>}
    {settings.data && <>
      <h2>Tài khoản thu chi ({settings.data.accounts.length})</h2>
      {!settings.data.accounts.length && <p>Chưa có quỹ.</p>}
      <ul>{settings.data.accounts.map(row => <li key={row.id}>
        <strong>{row.name}</strong> · {row.kind === 'BANK' ? row.bankCode + ' · ' + row.bankNumber : 'Tiền mặt'} · {row.active ? 'Đang hoạt động' : 'Đã ngừng'}
        {row.isDefault && ' · Mặc định'}{' '}
        <button type="button" className="button secondary" disabled={mutate.isPending} onClick={() => edit(row)}>Chỉnh sửa {row.name}</button>
      </li>)}</ul>
      <form className="form-fields" onSubmit={save}>
        <h2>{target ? 'Sửa quỹ' : 'Thêm quỹ'}</h2>
        <fieldset disabled={mutate.isPending}>
        <label className="field">Loại quỹ <select disabled={Boolean(target)} value={form.kind}
          onChange={e => setForm({...form,kind:e.target.value === 'BANK' ? 'BANK' : 'CASH',isDefault:false})}>
          <option value="BANK">Ngân hàng</option><option value="CASH">Tiền mặt</option>
        </select></label>
        <label className="field">Tên quỹ <input required maxLength={120} value={form.name}
          onChange={e => setForm({...form,name:e.target.value})}/></label>
        {form.kind === 'CASH' ? <label className="field">Kho
          <select disabled={Boolean(target)} required value={form.warehouseId} onChange={e=>setForm({...form,warehouseId:e.target.value})}>
            <option value="">Chọn kho</option>
            {settings.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
          </select></label> : <>
          <label className="field">Ngân hàng <input required list="configured-bank-codes" pattern="[A-Z0-9]{2,18}" maxLength={18} value={form.bankCode}
            onChange={e=>setForm({...form,bankCode:e.target.value.toUpperCase()})}/></label>
          <datalist id="configured-bank-codes">{settings.data?.banks.map(b=><option key={b} value={b}/>)}</datalist>
          <p>Mã nội bộ do Admin nhập; gợi ý từ các quỹ đã cấu hình, không phải danh bạ ngân hàng đã xác minh.</p>
          <label className="field">Số tài khoản <input inputMode="numeric" pattern="[0-9]{4,34}" required value={form.bankNumber}
            onChange={e=>setForm({...form,bankNumber:e.target.value})}/></label>
          <label className="field">Chủ tài khoản <input required maxLength={120} value={form.holder} onChange={e=>setForm({...form,holder:e.target.value})}/></label>
          <label><input type="checkbox" checked={form.isDefault} disabled={!form.active}
            onChange={e=>setForm({...form,isDefault:e.target.checked})}/> Tài khoản mặc định</label>
        </>}
        <label className="field">Ghi chú <textarea maxLength={500} value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label>
        {target && <label><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked,
          isDefault:e.target.checked && form.isDefault})}/> Đang hoạt động</label>}
        {remove ? <p role="alert">Xác nhận chỉ xóa quỹ chưa phát sinh giao dịch.</p> : null}
        <button type="submit" className="button">{remove ? 'Xác nhận xóa quỹ' : 'Lưu quỹ'}</button>{' '}
        {target && !remove && <button type="button" className="button secondary" onClick={()=>setRemove(true)}>Xóa quỹ chưa phát sinh</button>}{' '}
        {target && <button type="button" className="button secondary" onClick={()=>{setTarget(undefined);setForm(empty());setRemove(false);mutate.reset();}}>Bỏ chỉnh sửa</button>}
        </fieldset>
      </form>
    </>}
    {message && <p role="status">{message}</p>}
    {mutate.error && <p role="alert">{mutate.error.message}</p>}
  </section>;
}
