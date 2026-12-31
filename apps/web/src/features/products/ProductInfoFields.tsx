import { useState, type ReactElement } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { catalogNameKey, DiscardNotice, normalizeCatalogName, useDraftDismiss, useSubmitOnce, validCatalogName } from '../attributes/catalog-form.js';
import './product-info.css';

type Kind = components['schemas']['CatalogSetting']['kind'];
type Item = components['schemas']['CatalogSetting'];
type Draft = { categoryId: string; brandId: string; locationIds: string[]; weight: string; unit: 'g' | 'kg' };

export function infoDraft(input?: { categoryId?: string; brandId?: string | null; locationIds?: string[]; weightGrams?: number | null }): Draft {
  return { categoryId: input?.categoryId ?? '', brandId: input?.brandId ?? '', locationIds: input?.locationIds ?? [],
    weight: input?.weightGrams == null ? '' : String(input.weightGrams), unit: 'g' };
}

function grams(weight: string, unit: Draft['unit']) {
  const raw = weight.trim();
  if (!raw) return null;
  if (!/^\d+(?:[.,]\d{1,3})?$/u.test(raw) || raw.length > 15) return undefined;
  const [whole, fractional = ''] = raw.replace(',', '.').split('.');
  if (unit === 'g' && /[1-9]/u.test(fractional)) return undefined;
  const result = unit === 'kg' ? Number(whole) * 1000 + Number(fractional.padEnd(3, '0')) : Number(whole);
  return result <= 2_147_483_647 ? result : undefined;
}

export function infoChanges(draft: Draft, original?: Draft) {
  const weightGrams = grams(draft.weight, draft.unit);
  if (weightGrams === undefined) return { error: 'Trọng lượng phải là số không âm, quy đổi được thành số gram nguyên.' } as const;
  return {
    ...(draft.categoryId && draft.categoryId !== original?.categoryId ? { categoryId: draft.categoryId } : {}),
    ...(draft.brandId !== (original?.brandId ?? '') ? { brandId: draft.brandId || null } : {}),
    ...(JSON.stringify([...draft.locationIds].sort()) !== JSON.stringify([...(original?.locationIds ?? [])].sort())
      ? { locationIds: draft.locationIds } : {}),
    ...(weightGrams !== (original ? grams(original.weight, original.unit) : null) ? { weightGrams } : {}),
  };
}

const labels = { categories: 'Nhóm hàng', brands: 'Thương hiệu', locations: 'Vị trí' };
const key = (kind: Kind) => ['catalog-settings', kind] as const;

function categoryOptions(items: Item[]) {
  const children = new Map<string | null, Item[]>();
  for (const item of items) {
    const parent = item.parentId ?? null;
    children.set(parent, [...(children.get(parent) ?? []), item]);
  }
  const stack = (children.get(null) ?? []).map(item => ({ item, path: item.name })).reverse();
  const options: { id: string; name: string }[] = [];
  while (stack.length) {
    const { item, path } = stack.pop()!;
    options.push({ id: item.id, name: path });
    for (const child of [...(children.get(item.id) ?? [])].reverse()) stack.push({ item: child, path: path + ' / ' + child.name });
  }
  return options;
}

export function QuickAdd({ kind, categories, onCreated, trigger }: { trigger?: ReactElement; kind: Kind; categories: ReturnType<typeof categoryOptions>; onCreated?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const cache = useQueryClient();
  const label = labels[kind].toLocaleLowerCase('vi');
  const catalog = useSettings(kind, open);
  const dismiss = useDraftDismiss();
  const submitOnce = useSubmitOnce();
  const normalized = normalizeCatalogName(name);
  const duplicate = validCatalogName(normalized) && catalog.data?.some(item =>
    (kind !== 'categories' || (item.parentId ?? '') === parentId) && catalogNameKey(item.name) === catalogNameKey(normalized));
  const dirty = !!normalized || (kind === 'categories' && !!parentId);
  const add = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.POST('/api/v1/catalog-settings/{kind}', {
        params: { path: { kind } }, body: { name: normalized, ...(kind === 'categories' ? { parentId: parentId || null } : {}) },
      });
      if (!data) throw new Error(error?.detail ?? `Không tạo được ${label}.`);
      return data;
    },
    onSuccess: item => {
      cache.setQueryData<components['schemas']['CatalogSettingListItem'][]>(key(kind), rows =>
        [...(rows ?? []).filter(row => row.id !== item.id), { ...item, skuCount: 0 }]);
      onCreated?.(item.id);
      setOpen(false);
      void cache.invalidateQueries({ queryKey: key(kind) });
      void cache.invalidateQueries({ queryKey: ['products'] });
    },
  });
  return <Dialog.Root open={open} onOpenChange={next => {
    if (add.isPending) return;
    if (next) { dismiss.reset(); add.reset(); setName(''); setParentId(''); setOpen(true); }
    else dismiss.request(dirty, () => setOpen(false));
  }}>
    <Dialog.Trigger asChild>{trigger ?? <button className="button secondary" type="button">Tạo {label}</button>}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content">
        <Dialog.Title>Tạo {label}</Dialog.Title>
        <Dialog.Description className="sr-only">{onCreated ? 'Lưu vào danh mục và chọn cho hàng hóa đang nhập.' : 'Lưu vào danh mục hàng hóa.'}</Dialog.Description>
        <form aria-busy={add.isPending} onSubmit={event => {
          event.preventDefault();
          event.stopPropagation();
          if (!add.isPending && !dismiss.confirming && validCatalogName(normalized) && !duplicate) {
            submitOnce(() => add.mutateAsync());
          }
        }}>
          <fieldset className="form-fields dialog-form" disabled={add.isPending || dismiss.confirming}>
            <label className="field">Tên {label}<input required maxLength={100} value={name} aria-invalid={duplicate || undefined}
              onChange={event => setName(event.target.value)} /></label>
            {kind === 'categories' && <label className="field">Nhóm cha<select value={parentId} onChange={event => setParentId(event.target.value)}>
              <option value="">Chọn nhóm hàng</option>
              {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>}
            {duplicate && <p className="status-error" role="alert">Tên đã tồn tại</p>}
            {add.error && <p className="status-error" role="alert">{add.error.message}</p>}
            <div className="dialog-foot">
              <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
              <button className="button" type="submit" disabled={!validCatalogName(normalized) || !!duplicate}>{add.isPending ? 'Đang lưu…' : 'Lưu'}</button>
            </div>
          </fieldset>
        </form>
        {dismiss.confirming && <DiscardNotice onKeep={dismiss.keep} onDiscard={() => { dismiss.reset(); setOpen(false); }} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

/** Nút Tạo mới ở bộ lọc Nhóm hàng. */
export function CategoryCreateButton() {
  const query = useSettings('categories');
  return <QuickAdd kind="categories" categories={categoryOptions(query.data ?? [])} trigger={<button type="button" aria-label="Tạo mới nhóm hàng">Tạo mới</button>} />;
}

export function CategoryField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const query = useSettings('categories');
  const rows = categoryOptions(query.data ?? []);
  return <div className="product-info-picker">
    <label className="field">Nhóm hàng<select value={value} required disabled={!query.isSuccess}
      onChange={event => onChange(event.target.value)}>
      <option value="">{query.isPending ? 'Đang tải…' : 'Chọn nhóm hàng'}</option>
      {value && !rows.some(row => row.id === value) && <option value={value}>Nhóm hàng đã lưu</option>}
      {rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>
    <QuickAdd kind="categories" categories={rows} onCreated={onChange} />
    {query.isError && <button type="button" className="button secondary" onClick={() => void query.refetch()}>Tải lại nhóm hàng</button>}
  </div>;
}

export function useSettings(kind: Kind, enabled = true) {
  return useQuery({ queryKey: key(kind), enabled, queryFn: async ({ signal }) => {
    const { data, error } = await api.GET('/api/v1/catalog-settings/{kind}', { params: { path: { kind } }, signal });
    if (!data) throw new Error(error?.detail ?? 'Không tải được ' + labels[kind].toLocaleLowerCase('vi') + '.');
    return data;
  }, retry: false });
}

type InfoProps = { draft: Draft; onChange: (draft: Draft) => void };

/** Nhóm hàng và thương hiệu. */
export function ProductInfoFields({ draft, onChange, requiresCategory = false }: InfoProps & { requiresCategory?: boolean }) {
  const category = useSettings('categories');
  const brand = useSettings('brands');
  const categories = categoryOptions(category.data ?? []);
  function select(kind: 'categories' | 'brands', query: typeof category, rows: { id: string; name: string }[]) {
    const field = kind === 'categories' ? 'categoryId' : 'brandId';
    const label = labels[kind];
    const required = kind === 'categories' && requiresCategory;
    const unknown = draft[field] && !rows.some(row => row.id === draft[field]);
    return <div className="product-info-picker">
      <label className="field">{label}<select value={draft[field]} required={required}
        disabled={query.isPending || query.isError} onChange={event => onChange({ ...draft, [field]: event.target.value })}>
        <option value="" disabled={kind === 'categories' && Boolean(draft.categoryId)}>
          {query.isPending ? 'Đang tải…' : kind === 'categories' ? 'Chọn nhóm hàng' : 'Chọn thương hiệu'}
        </option>
        {unknown && <option value={draft[field]}>Mục đã lưu</option>}
        {rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <QuickAdd kind={kind} categories={categories} trigger={<button type="button" className="text-link" aria-label={'Tạo ' + label.toLocaleLowerCase('vi')}>Tạo mới</button>} onCreated={id => onChange({ ...draft, [field]: id })} />
      {query.isError && <button type="button" className="button secondary" onClick={() => void query.refetch()}>Tải lại {label.toLocaleLowerCase('vi')}</button>}
      {query.isSuccess && rows.length === 0 && <span className="dialog-description">Chưa có {label.toLocaleLowerCase('vi')}.</span>}
    </div>;
  }
  return <>
    {select('categories', category, categories)}
    {select('brands', brand, brand.data ?? [])}
  </>;
}

export function ProductLocationFields({ draft, onChange, wide = false }: InfoProps & { wide?: boolean }) {
  const location = useSettings('locations');
  return <fieldset className={wide ? 'product-info-locations work-wide' : 'product-info-locations'}>
      <legend>Vị trí</legend>
      {location.isPending && <p>Đang tải vị trí…</p>}
      {location.isError && <button type="button" className="button secondary" onClick={() => void location.refetch()}>Tải lại vị trí</button>}
      {location.isSuccess && !location.data.length && <p className="dialog-description">Chưa có vị trí.</p>}
      {!!location.data?.length && <div className="product-info-location-list">
        {location.data.map(item => <label key={item.id}><input type="checkbox" checked={draft.locationIds.includes(item.id)}
          onChange={event => onChange({ ...draft, locationIds: event.target.checked ? [...draft.locationIds, item.id]
            : draft.locationIds.filter(id => id !== item.id) })} /> {item.name}</label>)}
      </div>}
      <QuickAdd kind="locations" categories={[]} onCreated={id => onChange({ ...draft, locationIds: [...draft.locationIds, id] })} />
    </fieldset>;
}

export function ProductWeightField({ draft, onChange }: InfoProps) {
  return <div className="product-info-weight">
      <label className="field">Trọng lượng<input inputMode="decimal" maxLength={15} value={draft.weight}
        onChange={event => onChange({ ...draft, weight: event.target.value })} /></label>
      <label className="field">Đơn vị trọng lượng<select value={draft.unit}
        onChange={event => onChange({ ...draft, unit: event.target.value === 'kg' ? 'kg' : 'g' })}>
        <option value="g">g</option><option value="kg">kg</option>
      </select></label>
    </div>;
}
