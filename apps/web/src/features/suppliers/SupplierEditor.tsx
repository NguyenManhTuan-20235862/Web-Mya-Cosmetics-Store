import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { useId, useRef, useState } from 'react';
import { DiscardNotice, normalizeCatalogName, useDraftDismiss, useSubmitOnce, validCatalogName } from '../attributes/catalog-form.js';
import { supplierCode, SupplierError, supplierResult, useSupplierGroups, type CreateSupplier, type Group,
  type Supplier, type SupplierKeys, type UpdateSupplier } from './supplier-directory.js';

const profile = [
  ['phone', 'Điện thoại', 32], ['email', 'Email', 254], ['address', 'Địa chỉ', 300],
  ['notes', 'Ghi chú', 2000], ['companyName', 'Tên công ty', 200], ['taxCode', 'Mã số thuế', 32],
  ['identityNumber', 'Số CCCD/CMND', 32],
] as const;
type TextField = typeof profile[number][0];
type Field = TextField | 'name' | 'groupId' | 'provinceCode' | 'wardCode';
type Draft = Record<Field, string>;

function fromRecord(row?: Supplier): Draft {
  return { name: row?.name ?? '', groupId: row?.groupId ?? '', phone: row?.phone ?? '', email: row?.email ?? '',
    address: row?.address ?? '', provinceCode: row?.provinceCode ?? '', wardCode: row?.wardCode ?? '', notes: row?.notes ?? '', companyName: row?.companyName ?? '',
    taxCode: row?.taxCode ?? '', identityNumber: row?.identityNumber ?? '' };
}

function clean(value: string) { return value.replace(/\r\n/gu, '\n').trim(); }

function fieldErrors(draft: Draft) {
  const errors: Partial<Record<Field, string>> = {};
  const name = normalizeCatalogName(draft.name);
  if (!validCatalogName(name) || name.length > 100) errors.name = 'Nhập tên hợp lệ, tối đa 100 ký tự.';
  if (draft.phone.trim() && !/^\+?(?=[0-9 ().-]*\d)[0-9 ().-]+$/u.test(draft.phone.trim())) errors.phone = 'Số điện thoại không hợp lệ.';
  if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(draft.email.trim())) errors.email = 'Email không hợp lệ.';
  if (draft.taxCode.trim() && !/^(?=[0-9-]*\d)[0-9-]+$/u.test(draft.taxCode.trim())) errors.taxCode = 'Mã số thuế chỉ gồm chữ số và dấu gạch ngang.';
  if (draft.identityNumber.trim() && !/^\d+$/u.test(draft.identityNumber.trim())) errors.identityNumber = 'Số CCCD/CMND chỉ gồm chữ số.';
  for (const [key, , max] of profile) {
    const value = clean(draft[key]);
    if (value.length > max || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(value.replace(/[\n\t]/gu, ''))) {
      errors[key] = 'Nội dung không hợp lệ hoặc dài quá ' + max + ' ký tự.';
    }
  }
  return errors;
}

function createBody(draft: Draft): CreateSupplier {
  return {
    requestId: crypto.randomUUID(), name: normalizeCatalogName(draft.name), groupId: draft.groupId || null,
    phone: clean(draft.phone) || null, email: clean(draft.email) || null, address: clean(draft.address) || null,
    ...(draft.provinceCode ? { provinceCode: draft.provinceCode } : {}), ...(draft.wardCode ? { wardCode: draft.wardCode } : {}),
    notes: clean(draft.notes) || null, companyName: clean(draft.companyName) || null,
    taxCode: clean(draft.taxCode) || null, identityNumber: clean(draft.identityNumber) || null,
  };
}

function patchBody(draft: Draft, row: Supplier): UpdateSupplier {
  const before = fromRecord(row);
  const body: UpdateSupplier = { expectedVersion: row.version };
  if (normalizeCatalogName(draft.name) !== normalizeCatalogName(before.name)) body.name = normalizeCatalogName(draft.name);
  if (draft.groupId !== before.groupId) body.groupId = draft.groupId || null;
  if (draft.provinceCode !== before.provinceCode) body.provinceCode = draft.provinceCode || null;
  if (draft.wardCode !== before.wardCode) body.wardCode = draft.wardCode || null;
  for (const [key] of profile) if (clean(draft[key]) !== clean(before[key])) body[key] = clean(draft[key]) || null;
  return body;
}

const isUncertain = (error: unknown) => !(error instanceof SupplierError) || error.status >= 500 ||
  error.status === 408 || error.code === 'SUPPLIER_REQUEST_CONFLICT';

export function SupplierEditor({ record, invoiceFocus, keys, restoreFocus = false, onClose, onSaved }: {
  record?: Supplier; invoiceFocus?: boolean; keys: SupplierKeys; restoreFocus?: boolean;
  onClose: () => void; onSaved: (supplier: Supplier) => void;
}) {
  const groupLabelId = useId();
  const groups = useSupplierGroups(keys);
  const [draft, setDraft] = useState(() => fromRecord(record));
  const loadAreas = async (provinceCode?: string) => supplierResult(await api.GET('/api/v1/supplier-administrative-areas',
    provinceCode ? { params: { query: { provinceCode } } } : {}), 'Không tải được danh mục địa giới.').items;
  const provinces = useQuery({ queryKey: ['supplier-areas'], queryFn: () => loadAreas(), retry: false });
  const wards = useQuery({ queryKey: ['supplier-areas', draft.provinceCode], queryFn: () => loadAreas(draft.provinceCode),
    enabled: Boolean(draft.provinceCode), retry: false });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [groupOpen, setGroupOpen] = useState(false);
  const [uncertain, setUncertain] = useState<CreateSupplier>();
  const dialogRef = useRef<HTMLDivElement>(null);
  const dismiss = useDraftDismiss();
  const guard = useSubmitOnce();
  const patch = record ? patchBody(draft, record) : undefined;
  const changed = !patch || Object.keys(patch).length > 1;
  const dirty = (Object.keys(draft) as Field[]).some(key => draft[key] !== fromRecord(record)[key]);
  const save = useMutation({
    mutationFn: async (body: CreateSupplier | UpdateSupplier) => {
      try {
        if ('requestId' in body) return supplierResult(await api.POST('/api/v1/suppliers', { body }), 'Không thể tạo nhà cung cấp.');
        if (!record) throw new Error('Không tìm thấy hồ sơ cần sửa.');
        return supplierResult(await api.PATCH('/api/v1/suppliers/{id}', { params: { path: { id: record.id } }, body }), 'Không thể lưu nhà cung cấp.');
      } catch (error) {
        if ('requestId' in body) setUncertain(isUncertain(error) ? body : undefined);
        throw error;
      }
    },
    onSuccess: onSaved,
    onError: error => {
      if (error instanceof SupplierError && error.code === 'SUPPLIER_DUPLICATE') {
        setErrors({ name: error.message });
        requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLInputElement>('[name="name"]')?.focus());
      }
    },
  });
  const stale = save.error instanceof SupplierError && save.error.code === 'SUPPLIER_CHANGED';
  const close = () => { if (!save.isPending) dismiss.request(dirty || !!uncertain, onClose); };
  const setField = (key: Field, value: string) => {
    setDraft(current => ({ ...current, [key]: value, ...(key === 'provinceCode' && value !== current.provinceCode ? { wardCode: '' } : {}) }));
    setErrors(current => ({ ...current, [key]: undefined }));
    if (save.isError && !stale && !uncertain) save.reset();
  };
  function submit() {
    if (save.isPending || dismiss.confirming || stale || !changed) return;
    if (uncertain) { guard(() => save.mutateAsync(uncertain)); return; }
    const invalid = fieldErrors(draft);
    setErrors(invalid);
    for (const key of Object.keys(invalid)) {
      dialogRef.current?.querySelector<HTMLElement>('[name="' + key + '"]')?.focus();
      return;
    }
    guard(() => save.mutateAsync(patch ?? createBody(draft)));
  }
  const busy = save.isPending || dismiss.confirming;
  const fieldProps = (key: Field) => ({
    id: 'supplier-' + key, name: key, value: draft[key], 'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? 'supplier-error-' + key : undefined,
  });
  const fieldMessage = (key: Field) => errors[key]
    ? <span className="status-error" id={'supplier-error-' + key}>{errors[key]}</span> : null;
  const hints: Partial<Record<TextField, string>> = { email: 'email@gmail.com', address: 'Nhập địa chỉ', notes: 'Nhập ghi chú' };
  const textFields = (fields: Iterable<typeof profile[number]>) => Array.from(fields, ([key, label, max]) =>
    <label key={key} className={'field' + (key === 'notes' || key === 'address' ? ' supplier-span' : '')}>{label}
      {key === 'notes'
        ? <textarea {...fieldProps(key)} placeholder={hints[key]} rows={3} maxLength={max} onChange={event => setField(key, event.target.value)} />
        : <input {...fieldProps(key)} placeholder={hints[key]} type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
            inputMode={key === 'identityNumber' ? 'numeric' : undefined} maxLength={max}
            onChange={event => setField(key, event.target.value)} />}
      {fieldMessage(key)}
    </label>);
  return <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content ref={dialogRef} className="dialog-content supplier-editor"
        onCloseAutoFocus={event => { if (restoreFocus) event.preventDefault(); }}
        onOpenAutoFocus={event => {
          event.preventDefault();
          dialogRef.current?.querySelector<HTMLElement>(invoiceFocus ? '[name="companyName"]' : '[name="name"]')?.focus();
        }}>
        <Dialog.Title>{record ? 'Sửa nhà cung cấp' : 'Tạo nhà cung cấp'}</Dialog.Title>
        <Dialog.Description className="sr-only">Chỉ tên nhà cung cấp là bắt buộc.</Dialog.Description>
        <form noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
          <fieldset className="form-fields dialog-form supplier-form" disabled={busy || !!uncertain}>
            <label className="field">Tên nhà cung cấp
              <input {...fieldProps('name')} required placeholder="Bắt buộc" maxLength={400} onChange={event => setField('name', event.target.value)} />
              {fieldMessage('name')}
            </label>
            <label className="field">Mã nhà cung cấp<input value={record ? supplierCode(record) : 'Tự động'} readOnly /></label>
            {textFields(profile.slice(0, 2))}
            <section className="supplier-card" aria-label="Địa chỉ"><h3>Địa chỉ</h3>
            {textFields(profile.slice(2, 3))}
            <label className="field">Khu vực
              <select {...fieldProps('provinceCode')} disabled={!provinces.data} onChange={event => setField('provinceCode', event.target.value)}>
                <option value="">Chọn Tỉnh/Thành phố</option>
                {draft.provinceCode && !provinces.data?.some(item => item.code === draft.provinceCode) && <option value={draft.provinceCode}>{record?.province ?? draft.provinceCode}</option>}
                {provinces.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
              </select>
            </label>
            <label className="field">Phường/Xã
              <select {...fieldProps('wardCode')} disabled={!draft.provinceCode || !wards.data} onChange={event => setField('wardCode', event.target.value)}>
                <option value="">Chọn Phường/Xã</option>
                {draft.wardCode && !wards.data?.some(item => item.code === draft.wardCode) && <option value={draft.wardCode}>{record?.ward ?? draft.wardCode}</option>}
                {wards.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
              </select>
            </label>
            {(provinces.isError || wards.isError) && <p className="supplier-span status-error" role="status">Không tải được danh mục địa giới. <button className="button secondary" type="button"
              onClick={() => { if (provinces.isError) void provinces.refetch(); if (wards.isError) void wards.refetch(); }}>Tải lại địa giới</button></p>}
            </section>
            <section className="supplier-card" aria-label="Nhóm nhà cung cấp, ghi chú"><h3>Nhóm nhà cung cấp, ghi chú</h3>
            <div className="supplier-span supplier-group-field">
              <label className="field"><span id={groupLabelId}>Nhóm nhà cung cấp</span>
                <select {...fieldProps('groupId')} aria-labelledby={groupLabelId} disabled={!groups.data} onChange={event => setField('groupId', event.target.value)}>
                  <option value="">Chọn nhóm nhà cung cấp</option>
                  {!groups.data?.some(group => group.id === draft.groupId) && draft.groupId &&
                    <option value={draft.groupId}>{record?.groupName ?? 'Nhóm đã chọn'}</option>}
                  {groups.data?.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </label>
              {groups.isError && <button className="button secondary" type="button" onClick={() => void groups.refetch()}>Tải lại nhóm</button>}
              {groups.isPending && <span role="status">Đang tải nhóm…</span>}
              <button className="text-link" type="button" aria-label="Tạo mới nhóm nhà cung cấp" onClick={() => setGroupOpen(true)}>Tạo mới</button>
            </div>
            {textFields(profile.slice(3, 4))}
            </section>
            <section className="supplier-card" aria-label="Thông tin xuất hóa đơn"><h3>Thông tin xuất hóa đơn</h3>
            {textFields(profile.slice(4))}
            </section>
          </fieldset>
          {save.isError && <p className="status-error" role="alert">{uncertain
            ? 'Chưa xác nhận đã tạo hay chưa. Thử lại để kiểm tra đúng lần gửi này.'
            : save.error instanceof SupplierError ? save.error.message : 'Không thể lưu. Kiểm tra kết nối và thử lại.'}
            {stale && ' Đóng form rồi mở lại để dùng dữ liệu mới.'}</p>}
          {dismiss.confirming && <DiscardNotice onKeep={dismiss.keep} onDiscard={onClose} />}
          {!dismiss.confirming && <div className="dialog-foot">
            <Dialog.Close asChild><button className="button secondary" type="button" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
            <button className="button" type="submit" disabled={save.isPending || stale || !changed || (!uncertain && !normalizeCatalogName(draft.name))}>
              {save.isPending ? 'Đang lưu…' : uncertain ? 'Thử lại' : 'Lưu'}
            </button>
          </div>}
        </form>
        {groupOpen && <SupplierGroupEditor keys={keys} onClose={() => setGroupOpen(false)} onSaved={group => {
          setField('groupId', group.id); setGroupOpen(false);
        }} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function SupplierGroupEditor({ keys, onClose, onSaved }: {
  keys: SupplierKeys; onClose: () => void; onSaved: (group: Group) => void;
}) {
  const cache = useQueryClient();
  const dismiss = useDraftDismiss();
  const guard = useSubmitOnce();
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const opener = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const normalized = normalizeCatalogName(name);
  const save = useMutation({
    mutationFn: async () => supplierResult(await api.POST('/api/v1/supplier-groups', {
      body: { name: normalized, notes: clean(notes) || null },
    }), 'Không thể tạo nhóm nhà cung cấp.'),
    onSuccess: group => {
      cache.setQueryData<Group[]>(keys.groups, previous => previous ? [...previous.filter(item => item.id !== group.id), group] : [group]);
      void cache.invalidateQueries({ queryKey: keys.groups });
      onSaved(group);
    },
  });
  return <Dialog.Root open onOpenChange={open => {
    if (!open && !save.isPending) dismiss.request(Boolean(name || notes), onClose);
  }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content supplier-group-editor" onCloseAutoFocus={event => {
        event.preventDefault(); opener.current?.focus();
      }}>
        <Dialog.Title>Tạo nhóm nhà cung cấp</Dialog.Title>
        <Dialog.Description className="dialog-description">Mỗi nhà cung cấp có thể thuộc một nhóm.</Dialog.Description>
        <form onSubmit={event => {
          event.preventDefault();
          if (validCatalogName(normalized) && normalized.length <= 100 && !save.isPending && !dismiss.confirming) guard(() => save.mutateAsync());
        }}>
          <fieldset className="form-fields dialog-form" disabled={save.isPending || dismiss.confirming}>
            <label className="field">Tên nhóm nhà cung cấp<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
            <label className="field">Ghi chú<textarea rows={3} maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} /></label>
          </fieldset>
          {save.isError && <p role="alert" className="status-error">{save.error.message}</p>}
          {dismiss.confirming ? <DiscardNotice onKeep={dismiss.keep} onDiscard={onClose} /> :
            <div className="dialog-foot">
              <Dialog.Close asChild><button className="button secondary" type="button" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
              <button className="button" type="submit" disabled={save.isPending || !validCatalogName(normalized)}>{save.isPending ? 'Đang lưu…' : 'Lưu'}</button>
            </div>}
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
