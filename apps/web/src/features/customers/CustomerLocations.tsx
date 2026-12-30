import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { DiscardNotice, useDraftDismiss } from '../attributes/catalog-form.js';
import { dateVn } from '../../shared/date-time.js';
import { returnFocus } from '../../app/return-focus.js';

type Address = components['schemas']['CustomerAddress'];
const date = dateVn;
type EditableAddress = { purpose: 'SHIPPING' | 'PROFILE'; address?: Address | undefined };
export function CustomerAreaFields({ initialProvince = '', initialWard = '', required = true }: {
  initialProvince?: string; initialWard?: string; required?: boolean;
}) {
  const [province, setProvince] = useState(initialProvince);
  const [ward, setWard] = useState(initialWard);
  const load = async (code?: string) => {
    const result = await api.GET('/api/v1/customer-administrative-areas', code ? { params: { query: { provinceCode: code } } } : {});
    if (!result.data) throw new Error('Không tải được danh mục địa giới.');
    return result.data.items;
  };
  const provinces = useQuery({ queryKey: ['customer-areas'], queryFn: () => load(), retry: false });
  const wards = useQuery({ queryKey: ['customer-areas', province], queryFn: () => load(province), enabled: Boolean(province), retry: false });
  return <>
    <label className="field">Tỉnh/Thành phố<select name="provinceCode" value={province} required={required}
      onChange={event => { setProvince(event.target.value); setWard(''); }}>
      <option value="">Chọn tỉnh/thành</option>
      {province && !provinces.data?.some(item => item.code === province) && <option value={province}>{province}</option>}
      {provinces.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
    </select></label>
    <label className="field">Phường/Xã<select name="wardCode" value={ward} required={required} disabled={!province} onChange={event => setWard(event.target.value)}>
      <option value="">Chọn phường/xã</option>
      {ward && !wards.data?.some(item => item.code === ward) && <option value={ward}>{ward}</option>}
      {wards.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
    </select></label>
    {(provinces.isError || wards.isError) && <p role="alert">Không tải được danh mục địa giới. <button type="button" className="button secondary"
      onClick={() => { if (provinces.isError) void provinces.refetch(); if (wards.isError) void wards.refetch(); }}>Thử lại</button></p>}
  </>;
}

function AddressEditor({ id, version, edit, finish }: {
  id: string; version: number; edit: EditableAddress; finish: (saved: boolean) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  // A background refresh must not advance the version of an open draft.
  const [expectedVersion] = useState(version);
  const [active, setActive] = useState(edit.address?.active ?? true);
  const [isDefault, setDefault] = useState(edit.address?.isDefault ?? false);
  const formId = useId();
  const discard = useDraftDismiss();
  const dismiss = () => { if (!busy) discard.request(dirty, () => finish(false)); };
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || discard.confirming) return;
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? '').trim();
    const base = { expectedVersion, addressLine: get('addressLine'), provinceCode: get('provinceCode'), wardCode: get('wardCode') };
    const body = edit.purpose === 'PROFILE' ? { ...base, purpose: 'PROFILE' as const } : {
      ...base, purpose: 'SHIPPING' as const, active, isDefault: active && isDefault, label: get('label'),
      recipient: get('recipient'), phone: get('phone'), ...(edit.address ? { addressId: edit.address.id } : {}),
    };
    setBusy(true); setError('');
    try {
      const answer = await api.PUT('/api/v1/customers/{id}/addresses', { params: { path: { id } }, body });
      if (answer.data) finish(true);
      else {
        if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
        setError(answer.error?.detail ?? 'Không lưu được địa chỉ.');
      }
    } catch { setError('Mất kết nối. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content {...returnFocus} className="dialog-content supplier-editor customer-editor" aria-describedby={undefined}
      onInteractOutside={event => event.preventDefault()}>
      <Dialog.Title>{edit.purpose === 'PROFILE' ? 'Địa chỉ hồ sơ' : (edit.address ? 'Sửa địa chỉ nhận' : 'Thêm địa chỉ nhận mới')}</Dialog.Title>
      <form id={formId} className="customer-form" onSubmit={event => void save(event)} onChange={() => setDirty(true)}>
        <fieldset disabled={busy} className="customer-form-grid">
          {edit.purpose === 'SHIPPING' && <>
            <label className="field supplier-span">Tên địa chỉ<input name="label" required maxLength={150} placeholder="Ví dụ: Nhà riêng" defaultValue={edit.address?.label ?? ''} /></label>
            <label className="field">Tên người nhận<input name="recipient" required maxLength={150} defaultValue={edit.address?.recipient ?? ''} /></label>
            <label className="field">Số điện thoại<input name="phone" type="tel" required maxLength={16} defaultValue={edit.address?.phone ?? ''} /></label>
          </>}
          <label className="field supplier-span">Địa chỉ<input name="addressLine" required maxLength={500} placeholder="Số nhà, đường" defaultValue={edit.address?.addressLine ?? ''} /></label>
          <CustomerAreaFields initialProvince={edit.address?.provinceCode ?? ''} initialWard={edit.address?.wardCode ?? ''} />
          {edit.purpose === 'SHIPPING' && <>
            <label className="work-choice"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} /> Đang sử dụng</label>
            <label className="work-choice"><input type="checkbox" checked={active && isDefault} disabled={!active} onChange={event => setDefault(event.target.checked)} /> Đặt làm mặc định</label>
          </>}
        </fieldset>
        {error && <p className="status-error" role="alert">{error}</p>}
      </form>
      {discard.confirming ? <DiscardNotice onKeep={discard.keep} onDiscard={() => finish(false)} /> : <div className="dialog-foot">
        <button className="button secondary" type="button" disabled={busy} onClick={dismiss}>Bỏ qua</button>
        <button className="button" form={formId} disabled={busy}>{busy ? 'Đang lưu…' : 'Xong'}</button></div>}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

export function CustomerLocations({ id, accountId, canEdit }: { id: string; accountId: string; canEdit: boolean }) {
  const cache = useQueryClient();
  const [edit, setEdit] = useState<EditableAddress>();
  const [notice, setNotice] = useState('');
  const addresses = useQuery({ queryKey: ['customers', accountId, 'addresses', id], retry: false, gcTime: 0,
    queryFn: async ({ signal }) => {
      const result = await api.GET('/api/v1/customers/{id}/addresses', { params: { path: { id } }, signal });
      if (result.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
      if (!result.data) throw new Error('Không tải được địa chỉ khách hàng.');
      return result.data;
    },
  });
  if (addresses.isPending) return <p role="status">Đang tải địa chỉ…</p>;
  if (addresses.isError) return <p role="alert">{addresses.error.message}{' '}
    <button className="button secondary" type="button" onClick={() => void addresses.refetch()}>Thử lại</button></p>;
  const data = addresses.data;
  const profile = data.items.find(item => item.purpose === 'PROFILE');
  const shipping = data.items.filter(item => item.purpose === 'SHIPPING');
  return <div className="supplier-state">
    {notice && <p role="status" className="work-notice" data-tone="success">{notice}</p>}
    {shipping.length ? <div className="work-inset" tabIndex={0} role="region" aria-label="Bảng địa chỉ nhận hàng"><table className="work-table" data-cards="">
      <thead><tr><th scope="col">Tên địa chỉ</th><th scope="col">Tên người nhận</th><th scope="col">Số điện thoại</th><th scope="col">Địa chỉ nhận</th><th scope="col">Ngày tạo</th>{canEdit && <th scope="col"><span className="sr-only">Thao tác</span></th>}</tr></thead>
      <tbody>{shipping.map(item => <tr key={item.id}>
        <th scope="row">{item.label} {item.isDefault ? <span className="work-badge" data-tone="info">Mặc định</span> : !item.active && <span className="work-badge">Ngừng sử dụng</span>}</th>
        <td data-label="Tên người nhận">{item.recipient || '—'}</td><td className="work-code" data-label="Số điện thoại">{item.phone || '—'}</td>
        <td className="work-wide" data-label="Địa chỉ nhận">{[item.addressLine, item.ward, item.province].filter(Boolean).join(', ')}</td>
        <td className="work-code" data-label="Ngày tạo">{date.format(new Date(item.createdAt))}</td>
        {canEdit && <td><button type="button" className="text-link" aria-label={'Sửa địa chỉ ' + item.label} onClick={() => { setNotice(''); setEdit({ purpose: 'SHIPPING', address: item }); }}>Sửa</button></td>}
      </tr>)}</tbody></table></div> : <p className="supplier-empty">Chưa có địa chỉ nhận hàng.</p>}
    {canEdit && <div className="supplier-foot">
      <button type="button" className="button secondary" onClick={() => { setNotice(''); setEdit({ purpose: 'PROFILE', address: profile }); }}><ListToolbarIcon name="pencil" /> Địa chỉ hồ sơ</button>
      <button type="button" className="button" onClick={() => { setNotice(''); setEdit({ purpose: 'SHIPPING' }); }}><ListToolbarIcon name="plus" /> Địa chỉ mới</button>
    </div>}
    {edit && <AddressEditor id={id} version={data.version} edit={edit} finish={saved => {
      setEdit(undefined);
      if (saved) { setNotice('Đã lưu địa chỉ.'); void cache.invalidateQueries({ queryKey: ['customers', accountId] }); }
    }} />}
  </div>;
}
