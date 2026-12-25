import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useSubmitOnce } from '../features/attributes/catalog-form.js';
import { ListToolbarIcon } from './ListToolbarIcon.js';

/** Hộp chọn và sắp thứ tự cột của danh sách. `onSave` nhận null khi khôi phục mặc định. */
export function WorkColumns<Key extends string>({ title, labels, available, columns, onSave }: {
  title: string; labels: Partial<Record<Key, string>>; available: readonly Key[]; columns: readonly Key[];
  onSave: (columns: Key[] | null) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Key[]>([]);
  const once = useSubmitOnce();
  const save = useMutation({ mutationFn: onSave, onSuccess: () => setOpen(false) });
  const label = (key: Key) => labels[key] ?? key;
  return <Dialog.Root open={open} onOpenChange={next => {
    if (save.isPending) return;
    if (next) { save.reset(); setDraft([...columns]); }
    setOpen(next);
  }}>
    <Dialog.Trigger asChild><button type="button" className="button secondary list-toolbar-icon-button"
      aria-label="Cấu hình cột" title="Cấu hình cột"><ListToolbarIcon name="columns" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content work-columns">
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>Thứ tự cột được lưu cho tài khoản của bạn.</Dialog.Description>
      <form onSubmit={event => {
        event.preventDefault(); if (draft.length && !save.isPending) once(() => save.mutateAsync(draft));
      }}>
        <fieldset disabled={save.isPending}><legend>Cột hiển thị</legend>
          {available.map(key => <label key={key} className="work-choice"><input type="checkbox" checked={draft.includes(key)} onChange={event =>
            setDraft(current => event.target.checked ? [...current, key] : current.filter(column => column !== key))} /> {label(key)}</label>)}
        </fieldset>
        <ol aria-label="Thứ tự cột">
          {draft.map((key, index) => <li key={key}><span>{label(key)}</span>
            <div>{([-1, 1] as const).map(offset => <button key={offset} type="button" className="button secondary list-toolbar-icon-button" title={offset < 0 ? 'Đưa lên' : 'Đưa xuống'}
              disabled={save.isPending || index + offset < 0 || index + offset >= draft.length}
              aria-label={(offset < 0 ? 'Đưa lên: ' : 'Đưa xuống: ') + label(key)} onClick={() => {
                const copy = [...draft];
                [copy[index], copy[index + offset]] = [copy[index + offset]!, copy[index]!];
                setDraft(copy);
              }}><ListToolbarIcon name={offset < 0 ? 'chevronUp' : 'chevron'} /></button>)}</div>
          </li>)}
        </ol>
        {save.error && <p role="alert" className="status-error">{save.error.message}</p>}
        <div className="actions">
          <Dialog.Close asChild><button className="button secondary" type="button" disabled={save.isPending}>Hủy</button></Dialog.Close>
          <button type="button" className="button secondary" disabled={save.isPending} onClick={() => once(() => save.mutateAsync(null))}>Khôi phục mặc định</button>
          <button className="button" type="submit" disabled={save.isPending || !draft.length}>{save.isPending ? 'Đang lưu…' : 'Lưu cột'}</button>
        </div>
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
