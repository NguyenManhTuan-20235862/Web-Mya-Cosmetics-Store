import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { EmployeePayrollRules } from './EmployeePayrollRules.js';
import { collectEmployee, employeeLookupLabels, type EmployeeFields, type EmployeeLookup } from './employee-preview-data.js';

type DialogProps = { onClose: () => void; opener: RefObject<HTMLElement | null> };
type Tab = 'info' | 'salary';
const tabs = { info: 'Thông tin', salary: 'Thiết lập lương' } as const;
const cities = ['Hà Nội', 'Đà Nẵng', 'TP. Hồ Chí Minh'] as const;
const wards: Record<string, readonly string[]> = {
  'Hà Nội': ['Cầu Giấy', 'Ba Đình'],
  'Đà Nẵng': ['Hải Châu', 'Thanh Khê'],
  'TP. Hồ Chí Minh': ['Bến Thành', 'Bàn Cờ'],
};
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function EmployeePreviewForm({ onClose, opener, lookups, onSave }: DialogProps & {
  lookups: Record<EmployeeLookup, string[]>;
  onSave: (fields: EmployeeFields) => string | void;
}) {
  const [tab, setTab] = useState<Tab>('info');
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<{ message: string; field: string; tab: Tab } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (error && tab === error.tab) {
      const input = form.current?.elements.namedItem(error.field);
      if (input instanceof HTMLInputElement) {
        const section = input.closest('details');
        if (section) section.open = true;
        input.focus();
      }
    }
  }, [error, tab]);

  function changeTab(next: Tab) {
    if (next === tab) return;
    if (scroll.current) scroll.current.scrollTop = 0;
    setTab(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = collectEmployee(event.currentTarget, photo);
    const failure = !fields.name ? { message: 'Tên nhân viên là bắt buộc.', field: 'name' as const }
      : !fields.phone ? { message: 'Số điện thoại là bắt buộc.', field: 'phone' as const }
        : invalidEmail(event.currentTarget);
    if (failure) {
      changeTab('info');
      setError({ ...failure, tab: 'info' });
      return;
    }
    const invalidAmount = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>('.employee-rule-amount input:enabled'))
      .find(input => !input.validity.valid);
    if (invalidAmount) {
      changeTab('salary');
      setError({
        message: invalidAmount.max ? 'Nhập tỷ lệ thưởng từ 0 đến 100%.' : 'Nhập số nguyên từ 0 trở lên.',
        field: invalidAmount.name, tab: 'salary',
      });
      return;
    }
    const saveError = onSave(fields);
    if (saveError) {
      changeTab('info');
      setError({ message: saveError, field: 'code', tab: 'info' });
    }
  }

  return (
    <EmployeeDialog title="Thêm mới nhân viên" onClose={onClose} opener={opener} large
      onOpenAutoFocus={event => {
        event.preventDefault();
        nameInput.current?.focus();
      }}>
      <div className="employee-editor-tabs" role="tablist" aria-label="Nội dung hồ sơ nhân viên"
        onKeyDown={event => {
          const key = event.key;
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
          event.preventDefault();
          const next = key === 'Home' ? 'info' : key === 'End' ? 'salary' : tab === 'info' ? 'salary' : 'info';
          changeTab(next);
          document.getElementById(id + '-tab-' + next)?.focus();
        }}>
        {(Object.keys(tabs) as Tab[]).map(key => (
          <button key={key} type="button" role="tab" id={id + '-tab-' + key}
            aria-controls={id + '-panel-' + key} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1}
            onClick={() => changeTab(key)}>{tabs[key]}</button>
        ))}
      </div>
      <form ref={form} className="employee-editor-form" noValidate onSubmit={submit} onChange={() => { if (error) setError(null); }}>
        <div ref={scroll} className="employee-editor-scroll">
          <div id={id + '-panel-info'} className="employee-form-panel" role="tabpanel" aria-labelledby={id + '-tab-info'} hidden={tab !== 'info'}>
            <section className="employee-form-card employee-initial-card" aria-labelledby={id + '-initial'}>
              <h3 id={id + '-initial'}>Thông tin khởi tạo</h3>
              <div className="employee-initial-fields">
                <div className="employee-form-grid">
                  <label className="field employee-form-wide">Tên nhân viên
                    <input ref={nameInput} name="name" placeholder="Bắt buộc" aria-required="true" maxLength={100}
                      aria-invalid={error?.field === 'name' || undefined} aria-describedby={error?.field === 'name' ? id + '-error' : undefined} />
                  </label>
                  <label className="field employee-form-wide">Mã nhân viên
                    <input name="code" placeholder="Tự động" maxLength={32} aria-invalid={error?.field === 'code' || undefined}
                      aria-describedby={error?.field === 'code' ? id + '-error' : undefined} />
                  </label>
                  <label className="field employee-form-wide">Số điện thoại
                    <input name="phone" type="tel" placeholder="Bắt buộc" aria-required="true" maxLength={24}
                      aria-invalid={error?.field === 'phone' || undefined} aria-describedby={error?.field === 'phone' ? id + '-error' : undefined} />
                  </label>
                </div>
                <EmployeePhoto photo={photo} onChange={setPhoto} />
              </div>
            </section>
            <EmployeeFormSection title="Thông tin công việc">
              <SelectField label="Phòng ban" name="department" placeholder="Chọn phòng ban" options={lookups.department} />
              <SelectField label="Chức danh" name="position" placeholder="Chọn chức danh" options={lookups.position} />
              <label className="field">Ngày bắt đầu làm việc<input name="startDate" type="date" /></label>
              <SelectField label="Tài khoản đăng nhập" name="login" placeholder="Chọn tài khoản" options={['Tài khoản kho mẫu', 'Tài khoản bán hàng mẫu']} />
              <label className="field employee-form-wide">Ghi chú<textarea name="note" rows={2} maxLength={250} /></label>
            </EmployeeFormSection>
            <EmployeeFormSection title="Thông tin ngân hàng">
              <label className="field">Số tài khoản<input name="bankAccount" inputMode="numeric" maxLength={34} /></label>
              <SelectField label="Ngân hàng" name="bank" placeholder="Chọn ngân hàng" options={['Vietcombank', 'BIDV', 'MB', 'Techcombank']} />
              <label className="field employee-form-wide">Chủ tài khoản<input name="accountHolder" maxLength={100} /></label>
            </EmployeeFormSection>
            <EmployeeFormSection title="Thông tin cá nhân">
              <EmployeePersonalFields emailErrorId={error?.field === 'email' ? id + '-error' : undefined} />
            </EmployeeFormSection>
          </div>
          <div id={id + '-panel-salary'} className="employee-form-panel" role="tabpanel" aria-labelledby={id + '-tab-salary'} hidden={tab !== 'salary'}>
            <section className="employee-form-card employee-wage-card">
              <h3>Lương chính</h3>
              <SelectField label="Loại lương" name="salaryType" placeholder="Chọn loại lương" options={['Theo tháng', 'Theo ngày', 'Theo giờ']} />
            </section>
            <section className="employee-form-card employee-wage-card">
              <SelectField label="Mẫu lương" name="salaryTemplate" placeholder="Chọn mẫu lương có sẵn" options={['Mẫu nhân viên kho', 'Mẫu nhân viên bán hàng']} />
            </section>
            <EmployeePayrollRules />
          </div>
        </div>
        <footer className="employee-editor-footer">
          {error && <p id={id + '-error'} role="alert" className="status-error">{error.message}</p>}
          <Dialog.Close className="button secondary">Bỏ qua</Dialog.Close>
          {tab === 'salary' && (
            <button className="button secondary" type="button" disabled title="Chức năng mẫu lương chỉ hiển thị trong bản xem thử">
              Lưu và tạo mẫu lương mới
            </button>
          )}
          <button className="button" type="submit">Lưu</button>
        </footer>
      </form>
    </EmployeeDialog>
  );
}

export function EmployeeLookupDialog({ kind, onSave, onClose, opener }: DialogProps & {
  kind: EmployeeLookup; onSave: (value: string) => boolean;
}) {
  const label = employeeLookupLabels[kind].toLocaleLowerCase('vi');
  const [error, setError] = useState('');
  const name = useRef<HTMLInputElement>(null);
  return <EmployeeDialog title={'Tạo ' + label} onClose={onClose} opener={opener}
    onOpenAutoFocus={event => { event.preventDefault(); name.current?.focus(); }}>
    <form className="employee-lookup-form" onSubmit={event => {
      event.preventDefault();
      const value = name.current?.value.trim() ?? '';
      if (!value) setError('Nhập tên ' + label + '.');
      else if (!onSave(value)) setError('Tên ' + label + ' đã có.');
    }}>
      <label className="field">Tên {label}<input ref={name} name="lookup" required maxLength={60} onChange={() => setError('')} /></label>
      {error && <p role="alert" className="status-error">{error}</p>}
      <div className="actions"><Dialog.Close className="button secondary">Bỏ qua</Dialog.Close><button className="button" type="submit">Lưu</button></div>
    </form>
  </EmployeeDialog>;
}

function EmployeeDialog({ title, large, children, onOpenAutoFocus, onClose, opener }: DialogProps & {
  title: string; large?: boolean; children: ReactNode; onOpenAutoFocus: (event: Event) => void;
}) {
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className={large ? 'dialog-content employee-editor' : 'dialog-content employee-lookup'}
        onOpenAutoFocus={onOpenAutoFocus} onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus(); }}>
        <header className="employee-dialog-header">
          <div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>Dữ liệu mẫu trong phiên xem thử</Dialog.Description></div>
          <Dialog.Close className="button secondary employee-dialog-close" aria-label="Đóng"><ListToolbarIcon name="close" /></Dialog.Close>
        </header>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function EmployeeFormSection({ title, children }: { title: string; children: ReactNode }) {
  return <details className="employee-form-card employee-form-section">
    <summary>{title}<ListToolbarIcon name="chevron" /></summary>
    <div className="employee-form-grid">{children}</div>
  </details>;
}

function SelectField({ label, name, placeholder, options, value, onChange }: {
  label: string; name: string; placeholder: string; options: readonly string[];
  value?: string; onChange?: (value: string) => void;
}) {
  const id = useId();
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <select id={id} name={name} value={value} onChange={onChange ? event => onChange(event.currentTarget.value) : undefined}>
      <option value="">{placeholder}</option>
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </div>;
}

function invalidEmail(form: HTMLFormElement) {
  const input = form.elements.namedItem('email');
  if (input instanceof HTMLInputElement && input.validity.typeMismatch) {
    return { field: 'email' as const, message: 'Nhập email hợp lệ.' };
  }
}

function EmployeePersonalFields({ emailErrorId }: { emailErrorId: string | undefined }) {
  const [city, setCity] = useState('');
  const [ward, setWard] = useState('');
  return <>
    <label className="field">Số CMND/CCCD<input name="identityNumber" inputMode="numeric" maxLength={24} /></label>
    <div className="employee-personal-pair">
      <label className="field">Ngày sinh<input name="birthDate" type="date" /></label>
      <fieldset className="employee-gender">
        <legend>Giới tính</legend>
        <label><input type="radio" name="gender" value="male" /> Nam</label>
        <label><input type="radio" name="gender" value="female" /> Nữ</label>
      </fieldset>
    </div>
    <label className="field employee-form-wide">Địa chỉ<input name="address" maxLength={200} /></label>
    <SelectField label="Tỉnh/Thành phố" name="city" placeholder="Chọn Tỉnh/Thành phố" options={cities}
      value={city} onChange={value => { setCity(value); setWard(''); }} />
    <SelectField label="Xã/Phường/Đặc khu" name="ward" placeholder="Chọn Xã/Phường/Đặc khu" options={wards[city] ?? []}
      value={ward} onChange={setWard} />
    <label className="field">Email<input name="email" type="email" maxLength={100} aria-invalid={Boolean(emailErrorId) || undefined} aria-describedby={emailErrorId} /></label>
    <label className="field">Facebook<input name="facebook" maxLength={100} /></label>
  </>;
}

function EmployeePhoto({ photo, onChange }: { photo: File | null; onChange: (photo: File) => void }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!photo) return;
    const next = URL.createObjectURL(photo);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo]);

  return <div className="employee-photo">
    <div className="employee-photo-frame">
      {url && <img src={url} alt="Ảnh nhân viên đã chọn" />}
      <button type="button" className="button secondary" onClick={() => picker.current?.click()}>{photo ? 'Đổi ảnh' : 'Thêm ảnh'}</button>
      {!photo && <small>Mỗi ảnh không vượt quá 2 MB</small>}
      <input type="file" hidden ref={picker} accept={imageTypes.join(',')} onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        if (!imageTypes.includes(file.type)) setError('Chọn ảnh JPG, PNG hoặc WebP.');
        else if (file.size > 2 * 1024 * 1024) setError('Ảnh không được vượt quá 2 MB.');
        else { setError(''); onChange(file); }
      }} />
    </div>
    {error && <p className="status-error" role="alert">{error}</p>}
  </div>;
}

