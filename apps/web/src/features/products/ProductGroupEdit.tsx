import { useId, useRef, useState, type FormEvent } from 'react';
import { focusMoreMenu } from '../../app/MoreMenu.js';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import './group-shared-edit.css';

type Preview = components['schemas']['SharedEditPreview'];
type Changes = components['schemas']['SharedEditInput']['changes'];
type Options = { id: string; name: string; parentId?: string | null };
const labels: Record<keyof Changes, string> = {
  baseName: 'Tên cơ sở', categoryId: 'Nhóm hàng', brandId: 'Thương hiệu',
  description: 'Mô tả', orderNote: 'Ghi chú đặt hàng', invoiceNote: 'Ghi chú hóa đơn',
};
const textFields = ['description', 'orderNote', 'invoiceNote'] as const;
const key = (id: string) => ['products', 'shared-edit', id] as const;

function pathName(row: Options, items: Options[]) {
  const seen = new Set([row.id]);
  const path = [row.name];
  let parent = row.parentId;
  while (parent && !seen.has(parent)) {
    const found = items.find(item => item.id === parent);
    if (!found) break;
    path.unshift(found.name);
    seen.add(parent);
    parent = found.parentId;
  }
  return path.join(' / ');
}

export function ProductGroupEdit({ productId, onSaved }: { productId: string; onSaved: (quantity: number | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const [reviewed, setReviewed] = useState<Preview | null>(null);
  const [draft, setDraft] = useState<Changes>({});
  const [applyAll, setApplyAll] = useState(false);
  const applyHint = useId();
  const cache = useQueryClient();
  const source = useQuery({
    queryKey: key(productId), retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/products/{id}/shared-edit', { params: { path: { id: productId } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Chưa tải được chỉnh sửa nhóm.');
      return data;
    },
  });
  const categories = useOptions('categories', open);
  const brands = useOptions('brands', open);
  const update = useMutation({
    mutationFn: async ({ reviewed, changes }: { reviewed: Preview; changes: Changes }) => {
      const { data, error, response } = await api.PATCH('/api/v1/products/{id}/shared-edit', {
        params: { path: { id: productId } }, body: { version: reviewed.version, confirmed: true, changes },
      });
      if (!data) throw Object.assign(new Error(error?.detail ?? 'Không lưu được thông tin chung.'), { conflict: response.status === 409 });
      return data;
    },
    onSuccess: value => {
      setOpen(false);
      onSaved(value.updatedSkus);
      void cache.invalidateQueries({ queryKey: ['products'] });
      void cache.invalidateQueries({ queryKey: ['product-notes'] });
      void cache.invalidateQueries({ queryKey: ['product-copy-source'] });
    },
  });
  // The older API and production return no preview, so do not offer a nonfunctional action.
  if (!source.data) return null;
  const current = reviewed ?? source.data;
  const changes = Object.fromEntries(Object.entries(draft).filter(([field, value]) => {
    const normal = typeof value === 'string' ? value.trim().normalize('NFC') : value;
    return normal !== current.fields[field as keyof Changes];
  })) as Changes;
  const entries = Object.entries(changes) as [keyof Changes, string | null][];
  const valueFor = <K extends keyof Changes>(field: K) =>
    draft[field] === undefined ? current.fields[field] : draft[field];
  const conflict = update.error && 'conflict' in update.error && update.error.conflict === true;
  function guide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (applyAll && entries.length && !source.isFetching && !source.isError) setReviewed(current);
  }
  function onOpen(next: boolean) {
    if (update.isPending) return;
    if (next) {
      setReviewed(null);
      setDraft({});
      setApplyAll(false);
      onSaved(undefined);
      update.reset();
      void source.refetch();
    }
    setOpen(next);
  }

  return <>
    <Dialog.Root open={open} onOpenChange={onOpen}>
      <Dialog.Trigger asChild><button ref={opener} className="button secondary" type="button">Sửa thông tin chung</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content dialog-wide" onCloseAutoFocus={event=>focusMoreMenu(opener.current,event)}>
          <Dialog.Title>{reviewed ? 'Xác nhận áp dụng thông tin chung' : 'Sửa thông tin chung'}</Dialog.Title>
          <Dialog.Description>{reviewed ? 'Kiểm tra SKU và thay đổi trước khi áp dụng.' : 'Các trường này dùng chung cho mọi SKU trong nhóm.'}</Dialog.Description>
          {!reviewed ? <form className="form-fields dialog-form product-form" onSubmit={guide}>
            <label className="field work-wide">Tên cơ sở<input required maxLength={200} value={valueFor('baseName') ?? ''}
              onChange={event => setDraft({ ...draft, baseName: event.target.value })} /></label>
            <label className="field">Nhóm hàng<select aria-label="Nhóm hàng" value={valueFor('categoryId') ?? ''}
              disabled={categories.isPending || categories.isError} onChange={event => setDraft({ ...draft, categoryId: event.target.value })}>
              <option value="" disabled>Chưa phân nhóm</option>
              {categories.data?.map(row => <option key={row.id} value={row.id}>{pathName(row, categories.data)}</option>)}
            </select></label>
            <label className="field">Thương hiệu<select aria-label="Thương hiệu" value={valueFor('brandId') ?? ''}
              disabled={brands.isPending || brands.isError} onChange={event => setDraft({ ...draft, brandId: event.target.value || null })}>
              <option value="">Không có thương hiệu</option>
              {brands.data?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select></label>
            {categories.isError && <button type="button" className="button secondary" onClick={() => void categories.refetch()}>Tải lại nhóm hàng</button>}
            {brands.isError && <button type="button" className="button secondary" onClick={() => void brands.refetch()}>Tải lại thương hiệu</button>}
            {textFields.map(field => <label className="field work-wide" key={field}>{labels[field]}<textarea rows={2} maxLength={4000}
              value={valueFor(field) ?? ''} onChange={event => setDraft({ ...draft, [field]: event.target.value })} /></label>)}
            <div className="shared-edit-apply">
              <label><input type="checkbox" checked={applyAll} aria-describedby={applyHint}
                onChange={event => setApplyAll(event.target.checked)} /> Áp dụng cho cả nhóm</label>
              <p className="dialog-description" id={applyHint}>Chỉ áp dụng những trường bạn sửa trong số: {Object.values(labels).join(', ')}. Giá bán, mã vạch, mã SKU, tồn kho, ảnh và đơn vị của từng SKU giữ nguyên.</p>
            </div>
            {source.isError && <p className="status-error" role="alert">Không tải được danh sách SKU mới nhất.</p>}
            <div className="dialog-foot">
              {!applyAll && entries.length > 0 && <p className="dialog-foot-note">Tích “Áp dụng cho cả nhóm” để xem trước.</p>}
              <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
              <button type="submit" className="button" disabled={!applyAll || !entries.length || source.isFetching || source.isError}>Xem trước</button>
            </div>
          </form> : <div className="dialog-form">
            <p><strong>{current.skus.length} SKU đang kinh doanh</strong></p>
            <ul className="shared-edit-list" aria-label="SKU sẽ áp dụng">
              {current.skus.map(sku => <li key={sku.id}><strong>{sku.sku}</strong> · {sku.name}</li>)}
            </ul>
            <dl className="shared-edit-changes">{entries.map(([field, value]) => <div key={field}>
              <dt>{labels[field]}</dt><dd>{field === 'categoryId'
                ? categories.data?.find(row => row.id === value)?.name ?? 'Nhóm hàng đã chọn'
                : field === 'brandId' ? brands.data?.find(row => row.id === value)?.name ?? 'Không có thương hiệu' : value?.trim() || 'Xóa nội dung'}</dd>
            </div>)}</dl>
            <div className="dialog-foot">
              {update.error && <p role="alert" className="status-error">{update.error.message}</p>}
              <button type="button" className="button secondary" disabled={update.isPending} onClick={() => {
                update.reset(); setReviewed(null);
              }}>Quay lại</button>
              {conflict ? <button type="button" className="button" disabled={source.isFetching} onClick={async () => {
                const result = await source.refetch();
                if (result.isSuccess) { update.reset(); setReviewed(null); }
              }}>Tải lại danh sách</button>
                : <button type="button" className="button" disabled={update.isPending || !entries.length}
                  onClick={() => update.mutate({ reviewed: current, changes })}>
                  {update.isPending ? 'Đang lưu…' : 'Áp dụng cho ' + current.skus.length + ' SKU'}
                </button>}
            </div>
          </div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}

function useOptions(kind: 'categories' | 'brands', enabled: boolean) {
  return useQuery({ queryKey: ['catalog-settings', kind], enabled, retry: false, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/catalog-settings/{kind}', { params: { path: { kind } }, signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được danh mục.');
    return data;
  } });
}
