import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type CSSProperties } from 'react';
import { useSubmitOnce } from '../features/attributes/catalog-form.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';

const panelWidth = 480;

/** Bảng chọn cột mở ngay dưới nút, các cột xếp thành hai dãy đọc từ trên xuống. `onSave` nhận null khi khôi phục mặc định. */
export function WorkColumns<Key extends string>({ title, labels, available, columns, ordered = true, onSave }: {
  title: string; labels: Partial<Record<Key, string>>; available: readonly Key[]; columns: readonly Key[];
  /** Danh sách luôn xếp cột theo thứ tự cố định thì đặt false để ẩn phần đổi thứ tự. */
  ordered?: boolean; onSave: (columns: Key[] | null) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [draft, setDraft] = useState<Key[]>([]);
  const [place, setPlace] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const once = useSubmitOnce();
  const save = useMutation({ mutationFn: onSave, onSuccess: () => setOpen(false) });
  const label = (key: Key) => labels[key] ?? key;
  return <Dialog.Root open={open} onOpenChange={next => {
    if (save.isPending) return;
    if (next) {
      save.reset(); setDraft([...columns]); setOrdering(false);
      const from = trigger.current?.getBoundingClientRect(), width = document.documentElement.clientWidth;
      // Nút ở nửa trái màn hình thì bảng mở sang phải để không che menu.
      if (from) setPlace({ '--columns-top': from.bottom + 4 + 'px', '--columns-end': Math.max(8, from.left < width / 2 ? width - from.left - panelWidth : width - from.right) + 'px',
        '--columns-rows': Math.ceil(available.length / 2) } as CSSProperties);
    }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button ref={trigger} type="button" className="button secondary list-toolbar-icon-button"
      aria-label="Cấu hình cột" title="Cấu hình cột"><ListToolbarIcon name="columns" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay work-columns-overlay" /><Dialog.Content className="dialog-content work-columns" style={place}>
      <Dialog.Title className="sr-only">{title}</Dialog.Title>
      <Dialog.Description className="sr-only">Giữ ít nhất một cột. Cấu hình được lưu cho tài khoản của bạn.</Dialog.Description>
      <form onSubmit={event => {
        event.preventDefault();
        if (draft.length && !save.isPending) once(() => save.mutateAsync(ordered ? draft : available.filter(key => draft.includes(key))));
      }}>
        <fieldset disabled={save.isPending}><legend className="sr-only">Cột hiển thị</legend>
          {available.map(key => <label key={key} className="work-choice"><input type="checkbox" checked={draft.includes(key)}
            disabled={draft.length === 1 && draft.includes(key)} onChange={event =>
            setDraft(current => event.target.checked ? [...current, key] : current.filter(column => column !== key))} /> {label(key)}</label>)}
        </fieldset>
        {ordering && <ol aria-label="Thứ tự cột">
          {draft.map((key, index) => <li key={key}><span>{label(key)}</span>
            <div>{([-1, 1] as const).map(offset => <button key={offset} type="button" className="button secondary list-toolbar-icon-button" title={offset < 0 ? 'Đưa lên' : 'Đưa xuống'}
              disabled={save.isPending || index + offset < 0 || index + offset >= draft.length}
              aria-label={(offset < 0 ? 'Đưa lên: ' : 'Đưa xuống: ') + label(key)} onClick={() => {
                const copy = [...draft];
                [copy[index], copy[index + offset]] = [copy[index + offset]!, copy[index]!];
                setDraft(copy);
              }}><ListToolbarIcon name={offset < 0 ? 'chevronUp' : 'chevron'} /></button>)}</div>
          </li>)}
        </ol>}
        <div className="dialog-foot">
          {save.error && <p role="alert" className="status-error">{save.error.message}</p>}
          <div className="work-columns-links">
            {ordered && <button type="button" className="text-link" aria-expanded={ordering} onClick={() => setOrdering(value => !value)}>{ordering ? 'Ẩn thứ tự' : 'Đổi thứ tự cột'}</button>}
            <button type="button" className="text-link" disabled={save.isPending} onClick={() => once(() => save.mutateAsync(null))}>Khôi phục mặc định</button>
          </div>
          <Dialog.Close asChild><button className="button secondary" type="button" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
          <button className="button" type="submit" disabled={save.isPending || !draft.length}>{save.isPending ? 'Đang lưu…' : 'Lưu cột'}</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
