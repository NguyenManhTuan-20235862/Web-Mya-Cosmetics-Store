import { useId, useRef, useState, type RefObject, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { cashPartners, cashStaff, categories, draftVoucher, funds, partnerTypes, voucherKinds, type CashVoucher, type VoucherDraft, type VoucherFund, type VoucherKind } from './cashbook-preview-data.js';

type DialogCallbacks = {
  onClose: () => void;
  opener: RefObject<HTMLElement | null>;
  fallback: RefObject<HTMLButtonElement | null>;
};

export function CashVoucherEditor({ kind, fund, showFund, voucher, onSave, ...dialog }: DialogCallbacks & {
  kind: VoucherKind; fund: VoucherFund; showFund: boolean; voucher?: CashVoucher | undefined;
  onSave: (draft: VoucherDraft) => string | void;
}) {
  const initial = voucher ?? draftVoucher(kind, fund);
  const [fundChoice, setFundChoice] = useState(fund);
  const [partnerType, setPartnerType] = useState(initial.partner.type);
  const [newPartner, setNewPartner] = useState(Boolean(initial.partner.code || initial.partner.phone));
  const [error, setError] = useState('');
  const code = useRef<HTMLInputElement>(null);
  const partnerInput = useRef<HTMLInputElement>(null);
  const id = useId();
  const flow = kind === 'receipt' ? 'thu' : 'chi';
  const person = kind === 'receipt' ? 'nộp' : 'nhận';
  const currentFund = voucher?.fund ?? fundChoice;

  return <CashDialog {...dialog} title={(voucher ? 'Chỉnh sửa phiếu ' : 'Tạo phiếu ') + flow + ' ' + funds[currentFund].toLocaleLowerCase('vi')}
    wide onOpenAutoFocus={event => { event.preventDefault(); code.current?.focus(); }}>
    <form className="cash-editor-form" onChange={() => { if (error) setError(''); }} onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const read = (key: string) => String(data.get(key) ?? '').trim();
      const name = read('partner');
      const known = !newPartner && cashPartners.find(partner => partner.type === partnerType && partner.name === name);
      if (!name) {
        setError('Nhập tên người ' + person + '.');
        partnerInput.current?.focus();
        return;
      }
      const message = onSave({
        code: read('code'), kind, fund: currentFund, date: read('date'), category: read('category'), employee: read('employee'),
        partner: { type: partnerType, name, code: known ? known.code : read('partnerCode'), phone: known ? known.phone : read('phone') },
        amount: Number(read('amount')), note: read('note'), accounted: data.has('accounted'),
      });
      if (message) {
        setError(message);
        code.current?.focus();
      }
    }}>
      <div className="cash-editor-body">
        <div className="cash-editor-grid">
          {showFund && <div className="field cash-editor-wide"><label htmlFor={id + '-fund'}>Quỹ tiền</label>
            <select id={id + '-fund'} value={fundChoice} onChange={event => setFundChoice(event.currentTarget.value as VoucherFund)}>
              {(['cash', 'bank', 'wallet'] as const).map(key => <option key={key} value={key}>{funds[key]}</option>)}
            </select>
          </div>}
          <label className="field">Mã phiếu<input ref={code} name="code" defaultValue={initial.code} readOnly={Boolean(voucher)} placeholder="Tự động" maxLength={32} /></label>
          <label className="field">Thời gian<input name="date" type="datetime-local" required defaultValue={initial.date} /></label>
          <div className="field"><label htmlFor={id + '-category'}>Loại {flow}</label>
            <select id={id + '-category'} name="category" required defaultValue={initial.category}>
              <option value="">Chọn loại {flow}</option>{categories[kind].map(item => <option key={item}>{item}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor={id + '-employee'}>Người {flow}</label>
            <select id={id + '-employee'} name="employee" defaultValue={initial.employee}>
              {cashStaff.map(employee => <option key={employee}>{employee}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor={id + '-type'}>Đối tượng {person}</label>
            <select id={id + '-type'} value={partnerType} onChange={event => setPartnerType(event.currentTarget.value as keyof typeof partnerTypes)}>
              {Object.entries(partnerTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="field">
            <div className="cash-field-heading">
              <label htmlFor={id + '-partner'}>Tên người {person}</label>
              <button type="button" className="cash-text-action" aria-expanded={newPartner} onClick={() => {
                setNewPartner(value => !value);
                partnerInput.current?.focus();
              }}>{newPartner ? 'Thu gọn' : 'Tạo mới'}</button>
            </div>
            <input id={id + '-partner'} ref={partnerInput} name="partner" required maxLength={100}
              list={newPartner ? undefined : id + '-partners'} defaultValue={initial.partner.name} placeholder={'Tìm người ' + person} />
            <datalist id={id + '-partners'}>{cashPartners.filter(partner => partner.type === partnerType).map(partner => <option key={partner.code} value={partner.name} />)}</datalist>
          </div>
          {newPartner && <>
            <label className="field">Mã người {person}<input name="partnerCode" maxLength={32} defaultValue={initial.partner.code} /></label>
            <label className="field">Số điện thoại<input name="phone" type="tel" maxLength={24} defaultValue={initial.partner.phone} /></label>
          </>}
          <label className="field cash-editor-wide">Số tiền
            <input name="amount" className="cash-amount" type="number" inputMode="numeric" min={1} max={999_999_999_999} step={1}
              required placeholder="0" defaultValue={initial.amount || undefined} />
          </label>
          <label className="field cash-editor-wide">Ghi chú<textarea name="note" rows={3} maxLength={300} placeholder="Nhập ghi chú" defaultValue={initial.note} /></label>
        </div>
        <label className="cash-accounted"><input name="accounted" type="checkbox" defaultChecked={initial.accounted} />
          Hạch toán vào kết quả hoạt động kinh doanh
        </label>
        <p className="cash-editor-note">Phiếu mẫu có thể được đánh dấu để đưa vào báo cáo tài chính.
          <button type="button" className="cash-text-action" disabled> Xem báo cáo</button>
        </p>
      </div>
      <footer className="cash-dialog-footer">
        {error && <p className="status-error" role="alert">{error}</p>}
        <Dialog.Close className="button secondary">Bỏ qua</Dialog.Close>
        <button type="button" className="button secondary" disabled title="In chỉ hiển thị trong bản xem thử">Lưu &amp; In</button>
        <button type="submit" className="button">Lưu</button>
      </footer>
    </form>
  </CashDialog>;
}

export function CashCancelDialog({ voucher, onConfirm, ...props }: DialogCallbacks & { voucher: CashVoucher; onConfirm: () => void }) {
  return <CashDialog {...props} title="Hủy phiếu mẫu" description={'Hủy ' + voucherKinds[voucher.kind].toLocaleLowerCase('vi') + ' ' + voucher.code + ' trong phiên xem thử?'}>
    <div className="cash-dialog-footer">
      <Dialog.Close className="button secondary">Bỏ qua</Dialog.Close>
      <button className="button" type="button" onClick={onConfirm}>Xác nhận hủy</button>
    </div>
  </CashDialog>;
}

function CashDialog({ title, description = 'Dữ liệu mẫu trong phiên xem thử', wide, children, onOpenAutoFocus, onClose, opener, fallback }: DialogCallbacks & {
  title: string; description?: string; wide?: boolean; children: ReactNode; onOpenAutoFocus?: (event: Event) => void;
}) {
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content cash-dialog" data-wide={Boolean(wide)} onOpenAutoFocus={onOpenAutoFocus}
        onCloseAutoFocus={event => {
          event.preventDefault();
          (opener.current?.isConnected ? opener.current : fallback.current)?.focus();
        }}>
        <header className="cash-dialog-header">
          <div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{description}</Dialog.Description></div>
          <Dialog.Close className="button secondary cash-close" aria-label="Đóng"><ListToolbarIcon name="close" /></Dialog.Close>
        </header>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

