import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { CustomerAreaFields } from './CustomerLocations.js';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { DiscardNotice, useDraftDismiss } from '../attributes/catalog-form.js';
import { customerPhotoUrl, photoIssue, saveCustomerPhoto } from './CustomerPhoto.js';
import { returnFocus } from '../../app/return-focus.js';
import '../suppliers/suppliers.css';
import './customers.css';

type Profile = components['schemas']['CustomerDirectoryDetail'];
type Gender = 'FEMALE' | 'MALE' | 'OTHER';
export type ChosenCustomer = Pick<Profile, 'id' | 'code' | 'name' | 'primaryPhone'>;
const optional = (value: FormDataEntryValue | null) => String(value ?? '').trim() || null;

/** Khối gập được. Trường bắt buộc bị bỏ trống bên trong thì tự mở lại để thấy chỗ cần điền. */
function Card({ title, children }: { title: string; children: ReactNode }) {
  return <details open className="customer-card" onInvalidCapture={event => { event.currentTarget.open = true; }}>
    <summary><h3>{title}</h3><ListToolbarIcon name="chevron" /></summary><div>{children}</div></details>;
}

export function CustomerEditor({ customer, canEditAddress, canEditPhoto=false, onClose, onSaved, quick=false, initialQuery='' }: {
  canEditAddress: boolean; canEditPhoto?: boolean;
  customer?: Profile; onClose: () => void; onSaved: (id: string, selected: ChosenCustomer) => void;
  quick?: boolean; initialQuery?: string;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [duplicatePhone,setDuplicatePhone] = useState('');
  const compactPhone = initialQuery.trim().replace(/[ .()-]/gu, '');
  const initialPhone = /^\+?[0-9]{7,15}$/u.test(compactPhone) ? compactPhone : '';
  const initialName = initialPhone ? '' : initialQuery.trim();
  const [warning, setWarning] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const form = useId();
  const discard = useDraftDismiss();
  /** Ảnh chọn trong hộp chỉ gửi sau khi lưu hồ sơ: chưa đổi, tệp mới, hoặc gỡ ảnh. */
  const [photo, setPhoto] = useState<{ file?: File; url?: string }>();
  const [photoError, setPhotoError] = useState('');
  /** Hồ sơ đã lưu nhưng ảnh chưa lên; gửi lại chỉ gửi ảnh. */
  const [saved, setSaved] = useState<Profile>();
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  const policy = useQuery({ queryKey: ['customer-form-policy'], retry: false, gcTime: 0, queryFn: async ({ signal }) => {
    const response = await api.GET('/api/v1/customer-form-policy', { signal });
    if (response.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
    if (!response.data) throw new Error('Không tải được các trường bắt buộc.');
    return response.data;
  } });
  const duplicates = useQuery({
    queryKey: ['quick-customer-duplicates', duplicatePhone], enabled: quick && warning && !!duplicatePhone, retry: false, gcTime: 0,
    queryFn: async ({ signal }) => {
      const answer = await api.POST('/api/v1/customers/search', { body: { q: duplicatePhone, status: 'active', page: 1, pageSize: 100 }, signal });
      if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
      if (!answer.data) throw new Error('Không tìm được khách có sẵn. Vui lòng thử lại.');
      return answer.data.items.filter(item => item.active);
    },
  });
  const required = (field: components['schemas']['CustomerProfilePolicy']['required'][number]) =>
    policy.data?.required.includes(field) ?? false;
  const needsAddress = !customer?.profileAddressReady;
  const showAddress = needsAddress && (!customer || canEditAddress) && (!quick || required('profileAddress'));
  const missingAddressPermission = needsAddress && !showAddress && required('profileAddress');
  function dismiss() {
    if (busy) return;
    if (saved) onSaved(saved.id, saved); else discard.request(dirty, onClose);
  }
  function choosePhoto(file: File | undefined) {
    if (!file) return;
    const wrong = photoIssue(file);
    setPhotoError(wrong);
    if (!wrong) { setPhoto({ file, url: URL.createObjectURL(file) }); setDirty(true); }
  }
  async function finish(profile: Profile) {
    if (photo) {
      try { await saveCustomerPhoto(profile.id, profile.version, photo.file); }
      catch (issue) { setSaved(profile); setError('Đã lưu hồ sơ, chưa cập nhật được ảnh. ' + (issue instanceof Error ? issue.message : '')); return; }
    }
    onSaved(profile.id, profile);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (saved && !saving.current) {
      saving.current = true; setBusy(true); setError('');
      try { await finish(saved); } finally { saving.current = false; setBusy(false); }
      return;
    }
    if (discard.confirming || saving.current || !policy.data || policy.isError || missingAddressPermission) return;
    const form = new FormData(event.currentTarget);
    const allowSharedPhone = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'allow-shared';
    const addressLine = optional(form.get('addressLine'));
    const provinceCode = optional(form.get('provinceCode'));
    const wardCode = optional(form.get('wardCode'));
    const profileAddress = addressLine || provinceCode || wardCode ? {
      addressLine: addressLine ?? '', provinceCode: provinceCode ?? '', wardCode: wardCode ?? '',
    } : undefined;
    const profile = { name: String(form.get('name') ?? '').trim(), primaryPhone: optional(form.get('primaryPhone')),
      secondaryPhone: optional(form.get('secondaryPhone')), email: optional(form.get('email')),
      gender: optional(form.get('gender')) as Gender | null, birthDate: optional(form.get('birthDate')),
      facebook: optional(form.get('facebook')), notes: optional(form.get('notes')), allowSharedPhone, ...(profileAddress ? { profileAddress } : {}) };
    saving.current = true; setBusy(true); setError(''); setWarning(false); setDuplicatePhone('');
    try {
      const answer = customer
        ? await api.PATCH('/api/v1/customers/{id}', { params: { path: { id: customer.id } },
          body: { ...profile, expectedVersion: customer.version, ...(form.get('code') !== customer.code ? { code: String(form.get('code')) } : {}) } })
        : await api.POST('/api/v1/customers', { body: { ...profile, requestId } });
      if (answer.data) { await finish(answer.data); return; }
      if (answer.error?.code === 'CUSTOMER_PHONE_SHARED') { setWarning(true); setDuplicatePhone(profile.primaryPhone ?? ''); return; }
      if (answer.error?.code === 'CUSTOMER_REQUIRED_FIELDS') void policy.refetch();
      if (answer.error?.code === 'CUSTOMER_REQUEST_CONFLICT') {
        setError('Lượt lưu trước đã tạo hồ sơ. Hãy gửi lại nội dung ban đầu hoặc kiểm tra danh sách trước khi tạo khách mới.');
        return;
      }
      if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
      setError(answer.error?.detail ?? 'Không lưu được hồ sơ. Vui lòng thử lại.');
    } catch {
      setError('Mất kết nối. Giữ nguyên nội dung và thử lưu lại.');
    } finally { saving.current = false; setBusy(false); }
  }
  const locked = busy || !!saved;
  const text = (key: 'primaryPhone' | 'secondaryPhone' | 'email' | 'birthDate' | 'facebook', label: string, props: React.InputHTMLAttributes<HTMLInputElement>) =>
    <label className="field">{label}<input name={key} required={key !== 'secondaryPhone' && required(key)} defaultValue={customer?.[key] ?? ''} {...props} /></label>;
  const noteField = <label className="field supplier-span"><span className="sr-only">Ghi chú</span><textarea name="notes" placeholder="Nhập ghi chú" rows={3} defaultValue={customer?.notes ?? ''} maxLength={1000} /></label>;
  const image = photo ? photo.url : customer?.hasPhoto ? customerPhotoUrl(customer.id, customer.version) : undefined;
  return <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content {...returnFocus} className={'dialog-content supplier-editor customer-editor' + (quick ? '' : ' customer-editor-full')} aria-describedby={undefined} onInteractOutside={event => event.preventDefault()}>
        <Dialog.Title>{customer ? 'Sửa khách hàng' : quick ? 'Thêm khách nhanh' : 'Tạo khách hàng'}</Dialog.Title>
        {policy.isPending && <p role="status">Đang tải thiết lập hồ sơ…</p>}
        {policy.isError && <p role="alert">{policy.error.message}{' '}
          <button type="button" className="button secondary" onClick={() => void policy.refetch()}>Thử lại</button></p>}
        <form id={form} className="customer-form" onSubmit={event => void save(event)} onChange={() => {setDirty(true); setWarning(false);}}>
          <fieldset disabled={locked} className="customer-form-body">
            <div className="customer-form-main">
              <div className="customer-form-grid">
                <label className="field">Tên khách hàng<input name="name" placeholder="Bắt buộc" defaultValue={customer?.name ?? initialName} required maxLength={150} /></label>
                {customer ? <label className="field">Mã khách hàng<input name="code" defaultValue={customer.code} required maxLength={50} /></label>
                  : <label className="field">Mã khách hàng<input value="Tự động" readOnly /></label>}
                {text('primaryPhone', 'Điện thoại 1', { type: 'tel', maxLength: 16, ...(!customer && { defaultValue: initialPhone }) })}
                {!quick && text('secondaryPhone', 'Điện thoại 2', { type: 'tel', maxLength: 16 })}
                {(!quick || required('birthDate')) && text('birthDate', 'Sinh nhật', { type: 'date', min: '1900-01-01' })}
                {(!quick || required('gender')) && <label className="field">Giới tính<select name="gender" required={required('gender')} defaultValue={customer?.gender ?? ''}>
                  <option value="">Chọn giới tính</option><option value="FEMALE">Nữ</option><option value="MALE">Nam</option><option value="OTHER">Khác</option>
                </select></label>}
                {(!quick || required('email')) && text('email', 'Email', { type: 'email', maxLength: 254, placeholder: 'email@gmail.com' })}
                {(!quick || required('facebook')) && text('facebook', 'Facebook', { maxLength: 254, placeholder: 'facebook.com/username' })}
              </div>
              {canEditPhoto && !quick && <div className="customer-photo">
                <span className="customer-avatar">{image ? <img alt="Ảnh khách hàng" src={image} /> : <ListToolbarIcon name="user" />}</span>
                <div className="customer-photo-actions"><label className="text-link">{image ? 'Đổi ảnh' : 'Thêm ảnh'}<input type="file" className="sr-only" aria-label="Ảnh khách hàng" accept="image/jpeg,image/png,image/webp"
                  onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; choosePhoto(file); }} /></label>
                  {image && <button type="button" className="text-link" onClick={() => { setPhotoError(''); setPhoto(customer?.hasPhoto ? {} : undefined); setDirty(true); }}>Gỡ ảnh</button>}</div>
                <span className="work-hint">Tối đa 2 MB</span>
                {photoError && <p role="alert" className="status-error">{photoError}</p>}
              </div>}
            </div>
            {showAddress ? <Card title="Địa chỉ">
              <label className="field supplier-span">Địa chỉ<input name="addressLine" placeholder="Nhập địa chỉ" maxLength={500} required={required('profileAddress')} /></label>
              <CustomerAreaFields required={required('profileAddress')} />
            </Card> : customer?.profileAddress && <Card title="Địa chỉ"><p className="supplier-span">{customer.profileAddress}{canEditAddress && <small className="customers-debt-hint">Đổi ở tab Địa chỉ nhận hàng, nút Địa chỉ hồ sơ.</small>}</p></Card>}
            {!quick && <Card title="Ghi chú">{noteField}</Card>}
          </fieldset>
          {missingAddressPermission && <p role="alert">Cần người có quyền quản lý địa chỉ bổ sung địa chỉ hồ sơ trước khi lưu.</p>}
          {error && <p className="status-error" role="alert">{error}</p>}
          {warning && <p role="alert">Số điện thoại đã được dùng. Bạn có thể lưu nếu hai khách thực sự dùng chung số.</p>}
          {quick && warning && duplicatePhone && <section aria-label="Khách hàng có sẵn">
            {duplicates.isPending ? <p role="status">Đang tìm hồ sơ khách…</p> : duplicates.error ?
              <p role="alert">{duplicates.error.message} <button type="button" className="button secondary" onClick={()=>void duplicates.refetch()}>Thử lại</button></p> :
              duplicates.data?.length ? <><p>Chọn khách đã có hoặc xác nhận tạo mới nếu thực sự dùng chung số.</p>
                <ul>{duplicates.data.map(item=><li key={item.id}><button type="button" className="text-link"
                  onClick={()=>onSaved(item.id,item)}>{item.code} · {item.name}{item.primaryPhone && ' · '+item.primaryPhone}</button></li>)}</ul></> :
                <p>Không có hồ sơ đang hoạt động phù hợp. Kiểm tra lại trước khi tạo mới.</p>}
          </section>}
        </form>
        {discard.confirming ? <DiscardNotice onKeep={discard.keep} onDiscard={onClose} /> : <div className="dialog-foot">
          <button type="button" className="button secondary" disabled={busy} onClick={dismiss}>{saved ? 'Đóng, giữ hồ sơ' : 'Bỏ qua'}</button>
          <button className="button" form={form} value={warning ? 'allow-shared' : 'save'}
            disabled={busy || !policy.data || policy.isError || missingAddressPermission}>
            {busy ? 'Đang lưu…' : saved ? 'Tải lại ảnh' : warning ? 'Xác nhận dùng chung số' : 'Lưu'}
          </button>
        </div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

/** Mở hộp sửa từ nơi chỉ có mã khách, ví dụ màn Bán hàng. */
export function CustomerEditorById({ id, canEditAddress, onClose, onSaved }: { id: string; canEditAddress: boolean; onClose: () => void; onSaved: (customer: ChosenCustomer) => void }) {
  const profile = useQuery({ queryKey: ['customer-edit', id], retry: false, gcTime: 0, staleTime: Infinity, queryFn: async ({ signal }) => {
    const answer = await api.GET('/api/v1/customers/{id}', { params: { path: { id } }, signal });
    if (!answer.data) throw new Error(answer.error?.detail ?? 'Không tải được hồ sơ khách hàng.');
    return answer.data;
  } });
  if (profile.data) return <CustomerEditor customer={profile.data} canEditAddress={canEditAddress} canEditPhoto onClose={onClose} onSaved={(_id, item) => onSaved(item)} />;
  return profile.isError ? <p role="alert" className="pos-alert">{profile.error.message} <button type="button" className="text-link" onClick={() => void profile.refetch()}>Tải lại</button></p>
    : <p role="status" className="work-hint">Đang tải hồ sơ khách…</p>;
}
