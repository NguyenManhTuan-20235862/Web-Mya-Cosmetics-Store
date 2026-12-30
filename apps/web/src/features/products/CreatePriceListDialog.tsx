import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { priceListKey } from './PriceListPicker.js';
import { initialDraft, initialFormula, PriceFormulaFields } from './PriceFormula.js';
import { DiscardNotice, useDraftDismiss } from '../attributes/catalog-form.js';
import { returnFocus } from '../../app/return-focus.js';

type List = components['schemas']['SalePriceList'];
const localTime = (value: string) => value ? new Date(value + '+07:00').toISOString() : undefined;

export function CreatePriceListDialog({ lists, close, created }: { lists: List[]; close: () => void; created: (list: List) => void }) {
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [draft, setDraft] = useState({ ...initialDraft, source: 'NONE' as typeof initialDraft.source });
  const formula = initialFormula(draft);
  const badFormula = draft.source !== 'NONE' && !formula;
  const dirty = !!(name.trim() || start || end || draft.source !== 'NONE'), dismiss = useDraftDismiss();
  const cache = useQueryClient();
  const add = useMutation({
    mutationFn: async () => {
      const startsAt = localTime(start), endsAt = localTime(end);
      const body: components['schemas']['CreateSalePriceList'] = { name, active,
        ...(startsAt ? { startsAt } : {}), ...(endsAt ? { endsAt } : {}), ...(formula ? { formula } : {}) };
      const { data, error } = await api.POST('/api/v1/price-lists', { body });
      if (!data) throw new Error(error?.detail ?? 'Không tạo được bảng giá.');
      return data;
    },
    onSuccess: async list => {
      await cache.invalidateQueries({ queryKey: priceListKey }).catch(() => undefined);
      created(list);
    },
  });
  return <Dialog.Root open onOpenChange={open => { if (!open && !add.isPending) dismiss.request(dirty, close); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content {...returnFocus} className="dialog-content price-list-dialog">
      <Dialog.Title>Tạo bảng giá</Dialog.Title>
      <Dialog.Description className="sr-only">Giá trong bảng này không đổi giá chung và giá website.</Dialog.Description>
      <form className="work-form" aria-label="Tạo bảng giá" onSubmit={event => { event.preventDefault(); if (name.trim() && !add.isPending && !badFormula) add.mutate(); }}>
        <fieldset disabled={add.isPending}>
          <label className="field">Tên bảng giá<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
          <details className="price-list-section" open><summary>Hiệu lực</summary>
            <div className="price-list-row"><span>Hiệu lực</span><div className="price-list-dates">
              <input type="datetime-local" aria-label="Bắt đầu (giờ Việt Nam)" value={start} onChange={event => setStart(event.target.value)} />
              <span>đến</span>
              <input type="datetime-local" aria-label="Kết thúc (giờ Việt Nam)" value={end} onChange={event => setEnd(event.target.value)} /></div></div>
            <p className="work-hint">Bỏ trống thì bắt đầu ngay và kết thúc sau một năm.</p>
            <div className="price-list-row" role="radiogroup" aria-label="Trạng thái"><span>Trạng thái</span><div className="price-list-states">
              <label className="work-choice"><input type="radio" name="price-list-active" checked={active} onChange={() => setActive(true)} /> Áp dụng</label>
              <label className="work-choice"><input type="radio" name="price-list-active" checked={!active} onChange={() => setActive(false)} /> Chưa áp dụng</label></div></div>
          </details>
          <details className="price-list-section" open><summary>Công thức giá</summary>
            <p className="work-hint">Tạo công thức dựa trên giá vốn, giá nhập hoặc giá bán ở các bảng giá khác. Dùng để tính giá khi thêm hàng vào bảng.</p>
            <PriceFormulaFields creation draft={draft} change={setDraft} lists={lists} />
          </details>
          <p className="work-hint">Bảng giá đã tạo chưa sửa hoặc xóa được. Kiểm tra kỹ trước khi lưu.</p>
        </fieldset>
        {dismiss.confirming ? <DiscardNotice onKeep={dismiss.keep} onDiscard={close} /> : <div className="dialog-foot">
          {add.error && <p role="alert" className="status-error">{add.error.message}</p>}
          <Dialog.Close asChild><button type="button" className="button secondary" disabled={add.isPending}>Bỏ qua</button></Dialog.Close>
          <button className="button" type="submit" disabled={add.isPending || badFormula}>{add.isPending ? 'Đang lưu…' : 'Lưu'}</button>
        </div>}
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
