import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from 'react-router';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { SettingsSidebar } from '../attributes/SettingsSidebar.js';
import { SettingsCard, SettingsToc } from '../attributes/SettingsRows.js';
import './cashbook-settings.css';
import { bankLabel, bankMatches } from './bank-names.js';
import { useCashbookRequest } from './cashbook-request.js';

export const cashbookSettingsPath = '/settings/cashbook';
const sections = [{ id: 'tai-khoan', name: 'Quản lý tài khoản thu chi' }] as const;
const kinds = [['BANK','Tài khoản ngân hàng'],['CASH','Quỹ tiền mặt']] as const;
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
  const [kind,setKind] = useState<Editable['kind']>('BANK');
  const [form,setForm] = useState<Editable>(empty);
  const [target,setTarget] = useState<Account>();
  const [remove,setRemove] = useState(false);
  const [message,setMessage] = useState('');
  const [open,setOpen] = useState(false);
  const [confirmInactive,setConfirmInactive] = useState(false);
  const [bankSearch,setBankSearch] = useState('');
  const opener=useRef<HTMLButtonElement|null>(null);
  const saveButton=useRef<HTMLButtonElement|null>(null);
  const addButton=useRef<HTMLButtonElement|null>(null);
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
    requests.finish(); setOpen(false);setConfirmInactive(false);setTarget(undefined);setForm(empty());setRemove(false);setBankSearch('');
    setMessage(isRemove?'Đã xóa quỹ chưa phát sinh.':'Đã lưu thiết lập quỹ.');
    await cache.invalidateQueries({queryKey:['cashbook']});
  }});
  function edit(row: Account, button:HTMLButtonElement) {
    opener.current=button;setBankSearch('');setOpen(true);
    mutate.reset();setMessage('');setRemove(false);setTarget(row);
    setForm({...row,warehouseId:row.warehouseId??'',bankCode:row.bankCode??'',bankNumber:row.bankNumber??'',holder:row.holder??''});
  }
  function add(button:HTMLButtonElement) {
    opener.current=button;mutate.reset();setMessage('');setRemove(false);setTarget(undefined);setForm({...empty(),kind});setBankSearch('');setOpen(true);
  }
  function save(event: FormEvent) {
    event.preventDefault();setMessage('');
    if (mutate.isPending) return;
    setKind(form.kind);
    if (!remove && target?.active && !form.active) {setConfirmInactive(true);return;}
    mutate.mutate(remove);
  }
  const banks=settings.data?.banks.filter(bank=>bank===form.bankCode||bankMatches(bank,bankSearch))??[];
  const accounts=settings.data?.accounts.filter(row=>row.kind===kind)??[];
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" /><article className="settings-cards"><h1 className="sr-only">Thiết lập Sổ quỹ</h1>
      {message && <p role="status" className="cash-settings-done">{message}</p>}
      {settings.isPending && <p role="status">Đang tải quỹ…</p>}
      {settings.error && <p role="alert" className="status-error">{settings.error.message}</p>}
      {settings.data && <>
      <SettingsCard id="tai-khoan" titleId="cash-accounts" title="Quản lý tài khoản thu chi"
        note="Quản lý các tài khoản ngân hàng và quỹ tiền mặt dùng cho giao dịch thu chi của cửa hàng.">
        <div className="settings-card-body cash-accounts-body">
        <div className="work-tabs" role="group" aria-label="Loại quỹ">{kinds.map(([value,label])=><button key={value} type="button" aria-pressed={kind===value}
          onClick={()=>setKind(value)}>{label} <span className="cash-accounts-count">{settings.data.accounts.filter(row=>row.kind===value).length}</span></button>)}</div>
        <div className="cash-accounts-tools"><button ref={addButton} type="button" className="button secondary" onClick={event=>add(event.currentTarget)}><ListToolbarIcon name="plus" /> Thêm {kind==='BANK'?'tài khoản':'quỹ'}</button></div>
        <div className="work-inset" tabIndex={0} role="region" aria-label="Danh sách quỹ"><table className="work-table" data-cards="">
          <thead><tr>{(kind==='BANK'?['Số tài khoản','Ngân hàng','Chủ tài khoản']:['Tên quỹ','Kho']).map(label=><th key={label} scope="col">{label}</th>)}<th scope="col">Ghi chú</th><th scope="col">Trạng thái</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead>
          <tbody>{accounts.map(row => <tr key={row.id} data-open={target?.id===row.id||undefined}>
            <td className="work-text" data-label={kind==='BANK'?'Số tài khoản':'Tên quỹ'}><strong>{row.name}</strong>{kind==='BANK'&&<><br/>{row.bankNumber}</>}{row.isDefault && <> <span className="work-badge">Mặc định</span></>}</td>
            {kind==='BANK'?<><td data-label="Ngân hàng">{row.bankCode}</td><td data-label="Chủ tài khoản">{row.holder||'—'}</td></>
              :<td data-label="Kho">{settings.data.warehouses.find(w=>w.id===row.warehouseId)?.name??'—'}</td>}
            <td data-label="Ghi chú" className="cash-settings-note">{row.note||'—'}</td>
            <td data-label="Trạng thái"><span className="work-badge" data-tone={row.active?'success':undefined}>{row.active ? 'Đang hoạt động' : 'Ngừng hoạt động'}</span></td>
            <td className="numeric"><button type="button" className="text-link cash-fund-edit" aria-label={'Chỉnh sửa '+row.name} disabled={mutate.isPending} onClick={event => edit(row,event.currentTarget)}>Chỉnh sửa</button></td>
          </tr>)}</tbody></table>
          {!accounts.length && <p className="cash-accounts-empty">{kind==='BANK'?'Chưa thêm tài khoản ngân hàng':'Chưa thêm quỹ tiền mặt'}</p>}</div>
        </div>
      </SettingsCard>
      <Dialog.Root open={open} onOpenChange={next=>{if(!mutate.isPending){setOpen(next);if(!next)setConfirmInactive(false);}}}>
      <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content dialog-wide"
        onCloseAutoFocus={event=>{event.preventDefault();const button=opener.current;if(button?.isConnected&&!button.disabled)button.focus();else addButton.current?.focus();}}>
        <Dialog.Title>{target?'Sửa quỹ':'Thêm quỹ'}</Dialog.Title>
        <Dialog.Description>Quản lý quỹ nội bộ; không kết nối ngân hàng.</Dialog.Description>
      <form className="work-form cash-settings-form" onSubmit={save}>
        <fieldset disabled={mutate.isPending}><div className="work-fields">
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
          <label className="field">Tìm ngân hàng <input type="search" placeholder="Nhập tên hoặc mã ngân hàng" value={bankSearch} onChange={e=>setBankSearch(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter')e.preventDefault();}}/></label>
          <label className="field">Ngân hàng <select required value={form.bankCode} onChange={e=>setForm({...form,bankCode:e.target.value})}>
          <option value="">Chọn ngân hàng</option>
          {target?.bankCode&&!settings.data?.banks.includes(target.bankCode)&&<option value={target.bankCode}>{target.bankCode} (mã cũ, không hỗ trợ VietQR)</option>}
          {banks.map(b=><option key={b} value={b}>{bankLabel(b)}</option>)}
          </select></label>
          {bankSearch.trim()&&!banks.some(bank=>bankMatches(bank,bankSearch))&&<p role="status" className="work-hint work-wide">Không tìm thấy ngân hàng phù hợp.</p>}
          <label className="field">Số tài khoản <input inputMode="numeric" pattern="[0-9]{4,34}" required value={form.bankNumber}
            onChange={e=>setForm({...form,bankNumber:e.target.value})}/></label>
          <label className="field">Chủ tài khoản <input required maxLength={120} value={form.holder} onChange={e=>setForm({...form,holder:e.target.value})}/></label>
        </>}
        <label className="field work-wide">Ghi chú <textarea maxLength={500} value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label></div>
        {form.kind==='BANK' && <label className="work-choice"><input type="checkbox" checked={form.isDefault} disabled={!form.active}
            onChange={e=>setForm({...form,isDefault:e.target.checked})}/> Tài khoản mặc định</label>}
        {target && <label className="work-choice"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked,
          isDefault:e.target.checked && form.isDefault})}/> Đang hoạt động</label>}
        {remove ? <p role="alert" className="status-error">Xác nhận chỉ xóa quỹ chưa phát sinh giao dịch.</p> : null}
        {mutate.error && <p role="alert" className="status-error">{mutate.error.message}</p>}
        <div className="cash-settings-actions"><button ref={saveButton} type="submit" className="button">{remove ? 'Xác nhận xóa quỹ' : 'Lưu quỹ'}</button>
          <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
          {target && !remove && <button type="button" className="button secondary work-danger" onClick={()=>setRemove(true)}>Xóa quỹ chưa phát sinh</button>}</div>
        </fieldset>
      </form>
      <Dialog.Root open={confirmInactive} onOpenChange={setConfirmInactive}>
        <Dialog.Portal><Dialog.Overlay className="dialog-overlay"/><Dialog.Content className="dialog-content" onCloseAutoFocus={event=>{event.preventDefault();saveButton.current?.focus();}}>
          <Dialog.Title>Ngừng hoạt động tài khoản?</Dialog.Title>
          <Dialog.Description>Ngừng sử dụng {target?.name} trong giao dịch mới. Lịch sử vẫn được giữ nguyên; quỹ còn số dư hoặc giao dịch chờ xử lý sẽ không được ngừng.</Dialog.Description>
          <div className="dialog-foot">
            <Dialog.Close asChild><button type="button" className="button secondary">Quay lại</button></Dialog.Close>
            <button type="button" className="button danger" onClick={()=>{setConfirmInactive(false);mutate.mutate(false);}}>Xác nhận ngừng hoạt động</button>
          </div>
        </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
      </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
      </>}
    </article>
    <SettingsToc sections={sections} hint={<><p><b>Quỹ ngân hàng là sổ nội bộ.</b> Không kết nối hoặc kiểm tra số dư thực tại ngân hàng.</p><Link to="/cashbook">Về Sổ quỹ</Link></>} />
  </div>;
}
