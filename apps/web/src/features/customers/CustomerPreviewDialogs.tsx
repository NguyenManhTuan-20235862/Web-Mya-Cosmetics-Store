import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode, type RefObject } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import {
  customerAreas, customerEditableDefaults, customerGenders, customerInvoiceDefaults,
  type CustomerFields, type CustomerInvoiceFields, type CustomerPreviewRecord,
} from './customer-preview-data.js';

type DialogProps = {
  onClose: () => void;
  returnFocus: RefObject<HTMLElement | null>;
};
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotoBytes = 2 * 1024 * 1024;

export function CustomerPreviewEditor({ customer, taxOnly, groups, onSave, onClose, returnFocus }: DialogProps & {
  customer: CustomerPreviewRecord | undefined;
  taxOnly: boolean;
  groups: string[];
  onSave: (fields: CustomerFields, requestedCode: string) => string | void;
}) {
  const values = customer ?? customerEditableDefaults;
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(values.photo);
  const form = useRef<HTMLFormElement>(null);
  const title = taxOnly ? 'Thông tin xuất hóa đơn' : customer ? 'Chỉnh sửa khách hàng' : 'Tạo khách hàng';
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (key: string) => String(data.get(key) ?? '').trim();
    const invoice = Object.fromEntries(Object.keys(customerInvoiceDefaults).map(
      key => [key, read('invoice-' + key)],
    )) as CustomerInvoiceFields;
    const invoiceFields = {
      invoice, taxCode: read('taxCode'), type: read('type') === 'company' ? 'company' as const : 'person' as const,
    };
    if (taxOnly) {
      onSave({ ...values, ...invoiceFields }, '');
      return;
    }
    const name = read('name');
    if (!name) {
      setError('Nhập tên khách hàng.');
      form.current?.querySelector<HTMLInputElement>('[name="name"]')?.focus();
      return;
    }
    const gender = read('gender');
    const saveError = onSave({
      ...invoiceFields, name, phone: read('phone'), phone2: read('phone2'), email: read('email'),
      address: read('address'), area: read('area'), ward: read('ward'), group: read('group'), birthday: read('birthday'),
      note: read('note'), facebook: read('facebook'), photo, gender: gender === 'male' || gender === 'female' ? gender : '',
    }, read('code'));
    if (saveError) {
      setError(saveError);
      form.current?.querySelector<HTMLInputElement>('[name="code"]')?.focus();
    }
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content customer-profile-editor" data-invoice-only={taxOnly}
          onOpenAutoFocus={event => {
            const input = form.current?.querySelector<HTMLInputElement>(taxOnly ? '[name="taxCode"]' : '[name="name"]');
            if (input) {
              event.preventDefault();
              input.focus();
            }
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            returnFocus.current?.focus();
          }}>
          <header className="customer-profile-editor-header">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description className="dialog-description">Dữ liệu mẫu trong phiên xem thử</Dialog.Description>
            </div>
            <Dialog.Close className="button secondary customer-profile-editor-close" aria-label="Đóng">
              <ListToolbarIcon name="close" />
            </Dialog.Close>
          </header>
          <form className="customer-profile-editor-form" ref={form} onSubmit={submit} onChange={() => { if (error) setError(''); }}>
            <div className="customer-profile-editor-scroll">
              {!taxOnly && <>
                <div className="customer-editor-profile">
                  <div className="customer-editor-contacts">
                    <label className="field customer-editor-half">Tên khách hàng
                      <input required name="name" defaultValue={values.name} maxLength={100} placeholder="Bắt buộc" />
                    </label>
                    <label className="field customer-editor-half">Mã khách hàng
                      <input name="code" defaultValue={customer?.code} maxLength={32} readOnly={Boolean(customer)} placeholder="Tự động" />
                    </label>
                    <TextField label="Điện thoại 1" name="phone" type="tel" value={values.phone} maxLength={24} />
                    <TextField label="Điện thoại 2" name="phone2" type="tel" value={values.phone2} maxLength={24} />
                    <label className="field">Sinh nhật<input name="birthday" type="date" defaultValue={values.birthday} /></label>
                    <label className="field">Giới tính<select name="gender" defaultValue={values.gender}>
                      <option value="">Chọn giới tính</option>
                      {Object.entries(customerGenders).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                    </select></label>
                    <TextField label="Email" name="email" type="email" value={values.email} placeholder="email@gmail.com" className="customer-editor-half" />
                    <TextField label="Facebook" name="facebook" value={values.facebook} placeholder="facebook.com/username" className="customer-editor-half" />
                  </div>
                  <PhotoField photo={photo} onChange={setPhoto} />
                </div>
                <EditorSection title="Địa chỉ">
                  <div className="customer-editor-grid">
                    <TextField label="Địa chỉ" name="address" value={values.address} placeholder="Nhập địa chỉ" maxLength={200} className="customer-editor-wide" />
                    <label className="field">Khu vực<select name="area" defaultValue={values.area}>
                      <option value="">Chọn Tỉnh/Thành phố</option>{customerAreas.map(area => <option key={area}>{area}</option>)}
                    </select></label>
                    <TextField label="Phường/Xã" name="ward" value={values.ward} placeholder="Chọn Phường/Xã" />
                  </div>
                </EditorSection>
                <EditorSection title="Nhóm khách hàng, ghi chú">
                  <div className="customer-editor-grid">
                    <label className="field customer-editor-wide">Nhóm khách hàng<select name="group" defaultValue={values.group}>
                      <option value="">Chọn nhóm khách hàng</option>{groups.map(group => <option key={group}>{group}</option>)}
                    </select></label>
                    <label className="field customer-editor-wide">Ghi chú
                      <textarea name="note" defaultValue={values.note} maxLength={250} placeholder="Nhập ghi chú" rows={3} />
                    </label>
                  </div>
                </EditorSection>
              </>}
              {taxOnly ? <InvoiceFields values={values} /> :
                <EditorSection title="Thông tin xuất hóa đơn"><InvoiceFields values={values} /></EditorSection>}
            </div>
            <footer className="customer-profile-editor-footer">
              {error && <p className="status-error" role="alert">{error}</p>}
              <Dialog.Close className="button secondary">{customer ? 'Hủy' : 'Bỏ qua'}</Dialog.Close>
              <button className="button" type="submit">{customer ? 'Lưu mẫu' : 'Lưu'}</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return <details className="customer-editor-section" open>
    <summary>{title}<ListToolbarIcon name="chevron" /></summary>
    <div className="customer-editor-section-content">{children}</div>
  </details>;
}

function TextField({ label, name, value, placeholder, type = 'text', maxLength = 100, className }: {
  label: string; name: string; value: string; placeholder?: string; type?: 'text' | 'tel' | 'email';
  maxLength?: number; className?: string;
}) {
  return <label className={className ? 'field ' + className : 'field'}>{label}
    <input name={name} type={type} defaultValue={value} placeholder={placeholder} maxLength={maxLength} />
  </label>;
}

function PhotoField({ photo, onChange }: { photo: File | null; onChange: (file: File | null) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!photoTypes.includes(file.type)) {
      setError('Chọn ảnh JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > maxPhotoBytes) {
      setError('Ảnh không được vượt quá 2 MB.');
      return;
    }
    setError('');
    onChange(file);
  }

  return <div className="customer-editor-photo">
    <div className="customer-editor-photo-frame">
      {photo && url && <img src={url} alt="Ảnh khách hàng đã chọn" />}
      <button type="button" className="button secondary" onClick={() => picker.current?.click()}>{photo ? 'Đổi ảnh' : 'Thêm ảnh'}</button>
      {!photo && <p>Ảnh không được vượt quá 2 MB</p>}
      <input type="file" ref={picker} accept={photoTypes.join(',')} hidden onChange={selectPhoto} />
    </div>
    {error && <p className="status-error" role="alert">{error}</p>}
  </div>;
}

function InvoiceFields({ values }: { values: CustomerFields }) {
  const taxId = useId();
  const invoice = values.invoice;
  return <>
    <fieldset className="customer-editor-invoice-type">
      <legend>Loại khách hàng</legend>
      <label><input type="radio" name="type" value="person" defaultChecked={values.type === 'person'} /> Cá nhân / Hộ kinh doanh</label>
      <label><input type="radio" name="type" value="company" defaultChecked={values.type === 'company'} /> Doanh nghiệp</label>
    </fieldset>
    <div className="customer-editor-grid">
      <div className="field">
        <label htmlFor={taxId}>Mã số thuế</label>
        <div className="customer-editor-tax-code">
          <input id={taxId} name="taxCode" maxLength={32} defaultValue={values.taxCode} placeholder="Nhập mã số thuế" />
          <button type="button" className="button" disabled>Tra cứu MST</button>
        </div>
      </div>
      <TextField label="Tên đơn vị" name="invoice-organization" value={invoice.organization} placeholder="Nhập tên đơn vị" />
      <TextField label="Số CCCD/CMND" name="invoice-identityNumber" value={invoice.identityNumber} placeholder="Nhập số CCCD/CMND" maxLength={24} />
      <TextField label="Tên người mua" name="invoice-buyerName" value={invoice.buyerName} placeholder="Nhập tên người mua" />
      <TextField label="Địa chỉ" name="invoice-address" value={invoice.address} placeholder="Nhập địa chỉ" maxLength={200} className="customer-editor-wide" />
      <TextField label="Tỉnh/Thành phố" name="invoice-city" value={invoice.city} placeholder="Tìm Tỉnh/Thành phố" />
      <TextField label="Phường/Xã" name="invoice-ward" value={invoice.ward} placeholder="Tìm Phường/Xã" />
      <TextField label="Email" name="invoice-email" type="email" value={invoice.email} placeholder="email@gmail.com" />
      <TextField label="Số hộ chiếu" name="invoice-passport" value={invoice.passport} placeholder="Nhập số hộ chiếu" maxLength={24} />
      <label className="field">Ngân hàng<select name="invoice-bank" defaultValue={invoice.bank}>
        <option value="">Chọn ngân hàng</option>
        <option>Vietcombank</option><option>BIDV</option><option>MB</option><option>Techcombank</option>
      </select></label>
      <TextField label="Số điện thoại" name="invoice-phone" type="tel" value={invoice.phone} placeholder="Nhập số điện thoại" maxLength={24} />
      <TextField label="Số tài khoản ngân hàng" name="invoice-bankAccount" value={invoice.bankAccount} placeholder="Nhập số tài khoản ngân hàng" maxLength={34} />
    </div>
  </>;
}

export function CustomerPreviewGroup({ onSave, onClose, returnFocus }: DialogProps & { onSave: (name: string) => boolean }) {
  const [error, setError] = useState('');
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content customer-editor" onCloseAutoFocus={event => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}>
          <Dialog.Title>Tạo nhóm khách hàng</Dialog.Title>
          <Dialog.Description>Dữ liệu mẫu trong phiên xem thử</Dialog.Description>
          <form onSubmit={event => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get('group') ?? '').trim();
            if (!name) setError('Nhập tên nhóm.');
            else if (!onSave(name)) setError('Tên nhóm này đã có.');
          }}>
            <label className="field">Tên nhóm<input required name="group" maxLength={60} /></label>
            {error && <p className="status-error" role="alert">{error}</p>}
            <div className="actions"><Dialog.Close className="button secondary">Hủy</Dialog.Close>
              <button className="button" type="submit">Lưu nhóm mẫu</button></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
