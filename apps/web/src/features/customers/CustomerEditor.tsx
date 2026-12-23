import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { CustomerAreaFields } from './CustomerLocations.js';
import { useState, type FormEvent } from 'react';
import { api, type components } from '@mya/api-client';

type Profile = components['schemas']['CustomerDirectoryDetail'];
type Gender = 'FEMALE' | 'MALE' | 'OTHER';
const optional = (value: FormDataEntryValue | null) => String(value ?? '').trim() || null;

export function CustomerEditor({ customer, canEditAddress, onClose, onSaved }: {
  canEditAddress: boolean;
  customer?: Profile; onClose: () => void; onSaved: (id: string) => void;
}) {
  const [requestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const policy = useQuery({ queryKey: ['customer-form-policy'], retry: false, gcTime: 0, queryFn: async ({ signal }) => {
    const response = await api.GET('/api/v1/customer-form-policy', { signal });
    if (response.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
    if (!response.data) throw new Error('Không tải được các trường bắt buộc.');
    return response.data;
  } });
  const required = (field: components['schemas']['CustomerProfilePolicy']['required'][number]) =>
    policy.data?.required.includes(field) ?? false;
  const needsAddress = !customer?.profileAddressReady;
  const showAddress = needsAddress && (!customer || canEditAddress);
  const missingAddressPermission = needsAddress && !showAddress && required('profileAddress');
  function dismiss() {
    if (!busy && (!dirty || window.confirm('Bỏ các thay đổi chưa lưu?'))) onClose();
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !policy.data || policy.isError || missingAddressPermission) return;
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
    setBusy(true); setError(''); setWarning(false);
    try {
      const answer = customer
        ? await api.PATCH('/api/v1/customers/{id}', { params: { path: { id: customer.id } },
          body: { ...profile, expectedVersion: customer.version, ...(form.get('code') !== customer.code ? { code: String(form.get('code')) } : {}) } })
        : await api.POST('/api/v1/customers', { body: { ...profile, requestId } });
      if (answer.data) { onSaved(answer.data.id); return; }
      if (answer.error?.code === 'CUSTOMER_PHONE_SHARED') { setWarning(true); return; }
      if (answer.error?.code === 'CUSTOMER_REQUIRED_FIELDS') void policy.refetch();
      if (answer.error?.code === 'CUSTOMER_REQUEST_CONFLICT') {
        setError('Lượt lưu trước đã tạo hồ sơ. Hãy gửi lại nội dung ban đầu hoặc kiểm tra danh sách trước khi tạo khách mới.');
        return;
      }
      if (answer.response.status === 403) window.dispatchEvent(new Event('mya:permission-denied'));
      setError(answer.error?.detail ?? 'Không lưu được hồ sơ. Vui lòng thử lại.');
    } catch {
      setError('Mất kết nối. Giữ nguyên nội dung và thử lưu lại.');
    } finally { setBusy(false); }
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content" onInteractOutside={event => event.preventDefault()}>
        <Dialog.Title>{customer ? 'Sửa hồ sơ khách hàng' : 'Thêm khách hàng'}</Dialog.Title>
        <Dialog.Description>{customer ? 'Cập nhật hồ sơ, không đổi chứng từ lịch sử.' : 'Mã KH được cấp khi lưu thành công.'}</Dialog.Description>
        {policy.isPending && <p role="status">Đang tải thiết lập hồ sơ…</p>}
        {policy.isError && <p role="alert">{policy.error.message}{' '}
          <button type="button" className="button secondary" onClick={() => void policy.refetch()}>Thử lại</button></p>}
        <form className="work-form customers-dialog" onSubmit={event => void save(event)} onChange={() => {setDirty(true); setWarning(false);}}>
          <fieldset disabled={busy} className="work-fields">
            {customer && <label className="field">Mã khách hàng<input name="code" defaultValue={customer.code} required maxLength={50} /></label>}
            <label className="field">Tên khách hàng<input name="name" defaultValue={customer?.name ?? ''} required maxLength={150} /></label>
            <label className="field">Điện thoại chính<input name="primaryPhone" type="tel" required={required('primaryPhone')} defaultValue={customer?.primaryPhone ?? ''} maxLength={16} /></label>
            <label className="field">Điện thoại phụ<input name="secondaryPhone" type="tel" defaultValue={customer?.secondaryPhone ?? ''} maxLength={16} /></label>
            <label className="field">Email<input name="email" type="email" required={required('email')} defaultValue={customer?.email ?? ''} maxLength={254} /></label>
            <label className="field">Giới tính<select name="gender" required={required('gender')} defaultValue={customer?.gender ?? ''}>
              <option value="">Chưa có</option><option value="FEMALE">Nữ</option><option value="MALE">Nam</option><option value="OTHER">Khác</option>
            </select></label>
            <label className="field">Ngày sinh<input name="birthDate" type="date" required={required('birthDate')} min="1900-01-01" defaultValue={customer?.birthDate ?? ''} /></label>
            <label className="field">Facebook<input name="facebook" required={required('facebook')} defaultValue={customer?.facebook ?? ''} maxLength={254} /></label>
            <label className="field work-wide">Ghi chú<textarea name="notes" defaultValue={customer?.notes ?? ''} maxLength={1000} /></label>
            {showAddress && <>
              <label className="field">Địa chỉ hồ sơ<input name="addressLine" maxLength={500} required={required('profileAddress')} /></label>
              <CustomerAreaFields required={required('profileAddress')} />
            </>}
          </fieldset>
          {missingAddressPermission && <p role="alert">Cần người có quyền quản lý địa chỉ bổ sung địa chỉ hồ sơ trước khi lưu.</p>}
          {error && <p className="status-error" role="alert">{error}</p>}
          {warning && <p role="alert">Số điện thoại đã được dùng. Bạn có thể lưu nếu hai khách thực sự dùng chung số.</p>}
          <footer className="customers-dialog-foot">
            <button type="button" className="button secondary" disabled={busy} onClick={dismiss}>Bỏ qua</button>
            <button className="button" value={warning ? 'allow-shared' : 'save'}
              disabled={busy || !policy.data || policy.isError || missingAddressPermission}>
              {busy ? 'Đang lưu…' : warning ? 'Xác nhận dùng chung số' : 'Lưu hồ sơ'}
            </button>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
