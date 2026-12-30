import { useId, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import type { ProductCatalog, ProductNotes as Notes, ProductNotesInput } from './product-catalog.js';

const fields = [
  ['description', 'Mô tả'], ['orderNote', 'Ghi chú đặt hàng'], ['invoiceNote', 'Ghi chú hóa đơn'],
] as const;

export const productNotesKey = (id: string) => ['product-notes', id] as const;

type NotesProps = { productId: string; load: NonNullable<ProductCatalog['readNotes']> };
type EditProps = { saving: boolean; saveError: Error | null; onSave: (input: ProductNotesInput) => void };

export function ProductNotes({ productId, load, edit }: NotesProps & { edit?: EditProps }) {
  const notes = useQuery({ queryKey: productNotesKey(productId), queryFn: ({ signal }) => load(productId, signal) });
  if (notes.isPending) return <p role="status">Đang tải ghi chú…</p>;
  if (notes.isError && !notes.data) {
    return <div>
      <p className="status-error" role="alert">{notes.error.message}</p>
      <button className="button secondary" type="button" onClick={() => void notes.refetch()}>Thử lại</button>
    </div>;
  }
  if (edit) return <ProductNotesForm baseline={notes.data} {...edit} />;
  return (
    <dl className="product-note-cards">
      {fields.map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd className="product-note-text" data-empty={!notes.data[key] || undefined}>{notes.data[key] || (key === 'description' ? 'Chưa có mô tả' : 'Chưa có ghi chú')}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProductNotesForm({ baseline, saving, saveError, onSave }: EditProps & { baseline: Notes }) {
  const formId = useId();
  const [original] = useState(baseline);
  const [draft, setDraft] = useState(baseline);
  const changed: ProductNotesInput = {};
  for (const [key] of fields) {
    if (draft[key] !== original[key]) changed[key] = draft[key];
  }
  const dirty = Object.keys(changed).length > 0;
  return (
    <form onSubmit={event => { event.preventDefault(); if (dirty && !saving) onSave(changed); }} aria-busy={saving}>
      <fieldset className="form-fields dialog-form" disabled={saving}>
        <legend className="sr-only">Mô tả, ghi chú</legend>
        {fields.map(([key, label]) => <div className="field" key={key}>
          <label htmlFor={formId + key}>{label}</label>
          <textarea id={formId + key} maxLength={4000} rows={3} value={draft[key]}
            onChange={event => setDraft({ ...draft, [key]: event.target.value })} />
        </div>)}
        <div className="dialog-foot">
          {saveError && <p className="status-error" role="alert">{saveError.message}</p>}
          <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
          <button type="submit" className="button" disabled={!dirty}>{saving ? 'Đang lưu…' : 'Lưu ghi chú'}</button>
        </div>
      </fieldset>
    </form>
  );
}
