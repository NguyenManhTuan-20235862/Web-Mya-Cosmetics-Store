import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api, type components } from '@mya/api-client';
import { GoodsSettingsLink } from '../attributes/GoodsSettingsNav.js';
import { ProductCreateDialog } from '../products/ProductCreateDialog.js';
import { productCatalog } from '../products/product-catalog.js';
import { StocktakeFinalize } from './StocktakeFinalize.js';
import { StocktakeDirectory, stocktakeStatus, stocktakeDate as date, stocktakeNumber as numberFormat, formatStocktakeVnd } from './StocktakeDirectory.js';
import { StocktakeExport, useStocktakeTemplate } from './StocktakeFiles.js';
import { readStocktakeXlsx } from './stocktake-xlsx.js';
import './stocktake.css';

export const stocktakesPath = '/inventory/stocktakes';
type Item = components['schemas']['StocktakeSearchItem'];
type Detail = components['schemas']['StocktakeDetail'];
type Line = Detail['lines'][number];
type DraftLine = Pick<Line, 'productId' | 'sku' | 'name' | 'unit' | 'active' | 'onHand' | 'version' | 'actual'> & Partial<Pick<Line, 'currentSku' | 'unitId'>>;
type DraftInput = components['schemas']['StocktakeDraftInput'];
type Props = { accountId: string; canCreate: boolean; canCreateProduct: boolean; canManageUnits: boolean;
  canSeeSalePrice: boolean; canEditPrice: boolean; canSeeSuppliers: boolean; canViewProduct: boolean;
  canPrint: boolean; canExport: boolean; canSnapshotPrint?: boolean };
const number = (value: number) => numberFormat.format(value);

export function Stocktakes(props: Props) {
  const [params, update] = useSearchParams();
  const editing = params.get('edit');
  const copying = props.canCreate ? params.get('copy') : null;
  const creating = params.get('new') === '1' && props.canCreate;
  const close = new URLSearchParams(params);
  close.delete('draft');
  const onSaved = (id: string) => update({ draft: id }, { replace: true });
  return <section className="stocktake-screen">
    <div className="actions stocktake-list-header"><h1>Kiểm kho</h1>{props.canManageUnits && !creating && !editing && !copying && <GoodsSettingsLink />}</div>
    {editing ? <EditDraft key={editing} {...props} id={editing} onSaved={onSaved} />
      : copying ? <CopyDraft key={copying} {...props} id={copying} onSaved={onSaved} />
      : creating ? <DraftForm key="new" {...props} onSaved={onSaved} />
      : <StocktakeDirectory accountId={props.accountId} canCreate={props.canCreate} canExport={props.canExport}
        detail={id => <DraftDetail key={id} id={id} {...props} close={stocktakesPath + (close.size ? '?' + close.toString() : '')} />} />}
  </section>;
}

function useDraft(id: string, accountId: string) {
  return useQuery({
    queryKey: ['stocktake-draft', accountId, id],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/stocktakes/{id}', { params: { path: { id } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được phiếu kiểm kho.');
      return data;
    },
  });
}

function EditDraft(props: Props & { id: string; onSaved: (id: string) => void }) {
  const query = useDraft(props.id, props.accountId);
  if (query.isPending) return <p role="status">Đang tải phiếu…</p>;
  if (query.isError) return <Retry message={query.error.message} retry={() => void query.refetch()} />;
  if (!query.data.canEdit) return <p role="alert">Phiếu này không thể sửa.</p>;
  return <DraftForm {...props} draft={query.data} />;
}

function CopyDraft(props: Props & { id: string; onSaved: (id: string) => void }) {
  const query = useQuery({
    queryKey: ['stocktake-copy', props.accountId, props.id],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/stocktakes/{id}/copy-candidate', { params: { path: { id: props.id } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được hàng để sao chép.');
      return data;
    },
  });
  if (query.isPending) return <p role="status">Đang đọc tồn hiện tại của hàng trong phiếu…</p>;
  if (query.isError) return <Retry message={query.error.message} retry={() => void query.refetch()} />;
  return <DraftForm {...props} copied={query.data.lines.map(line => toDraftLine(line))} omitted={query.data.omittedSkus} />;
}

const stocktakeBasisChanged = (old: DraftLine, next: { version: number; unitId?: string }) =>
  old.version !== next.version || (!!old.unitId && !!next.unitId && old.unitId !== next.unitId);

function toDraftLine(product: Omit<Item, 'unitId'> & Partial<Pick<Item, 'unitId'>>): DraftLine {
  return { productId: product.id, sku: product.sku, name: product.name, active: product.active,
    ...(product.unitId ? { unitId: product.unitId } : {}), unit: product.unit, onHand: product.onHand, version: product.version, actual: null };
}

function DraftDetail({ id, accountId, canExport, canPrint, canSnapshotPrint, canViewProduct, close }: Pick<Props, 'accountId' | 'canExport' | 'canPrint' | 'canSnapshotPrint' | 'canViewProduct'> & {
  id: string; close: string;
}) {
  const query = useDraft(id, accountId);
  const [search, setSearch] = useState('');
  if (query.isPending) return <p role="status">Đang tải chi tiết phiếu…</p>;
  if (query.isError) return <Retry message={query.error.message} retry={() => void query.refetch()} />;
  const draft = query.data;
  const term = fold(search);
  const visible = draft.lines.filter(row => fold(row.sku + ' ' + row.name).includes(term));
  return <section className="stocktake-inline stocktake-stack" aria-label="Chi tiết phiếu kiểm kho">
    <div className="actions stocktake-list-header">
      <h3>{draft.code} · {stocktakeStatus[draft.status]}</h3>
      <Link to={close}>Về danh sách phiếu</Link>
    </div>
    <div className="stocktake-meta">
      <div><span>Người tạo</span><strong>{draft.creator}</strong></div>
      <div><span>Ngày tạo</span><strong>{date.format(new Date(draft.createdAt))}</strong></div>
      {draft.finalizedAt && <div><span>{draft.status === 'BALANCED' ? 'Ngày cân bằng' : 'Ngày hủy'}</span>
        <strong>{date.format(new Date(draft.finalizedAt))}</strong></div>}
      {draft.finalizedByName && draft.status === 'BALANCED' && <div><span>Người cân bằng</span><strong>{draft.finalizedByName}</strong></div>}
    </div>
    {draft.cancelReason && <p>Lý do hủy: {draft.cancelReason}</p>}
    <label className="field stocktake-detail-search">Tìm hàng trong phiếu<input type="search" maxLength={100}
      value={search} onChange={e => setSearch(e.target.value)} /></label>
    {visible.length ? <LineTable lines={visible} canViewProduct={canViewProduct} />
      : <p>Không có hàng khớp với nội dung tìm.</p>}
    <StocktakeTotals lines={draft.lines} {...(canExport ? { valueVnd: draft.valueVnd } : {})} />
    <StocktakeNote key={draft.id + ':' + draft.version} draft={draft} accountId={accountId} />
    <div className="actions">
      {draft.canEdit && <Link className="button secondary" to={'?edit=' + draft.id}>Sửa phiếu tạm</Link>}
      {draft.canCopy && <Link className="button secondary" to={'?copy=' + draft.id}>Sao chép</Link>}
      {canExport && <StocktakeExport id={draft.id} />}
      {canPrint && (canSnapshotPrint&&draft.status==='BALANCED' ? <PrintSnapshotLinks kind="STOCKTAKE" id={draft.id} revision={draft.version} /> : <StocktakePrint draft={draft} />)}
    </div>
    {(draft.canBalance || draft.canCancel) && <StocktakeFinalize key={id + ':' + draft.version} draft={draft} accountId={accountId} />}
  </section>;
}

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();

function StocktakeTotals({ lines, valueVnd }: { lines: DraftLine[]; valueVnd?: string | null }) {
  let increase = 0;
  let decrease = 0;
  let counted = 0;
  for (const row of lines) {
    if (row.actual === null || !Number.isInteger(row.actual)) continue;
    counted++;
    const delta = row.actual - row.onHand;
    if (delta > 0) increase += delta;
    if (delta < 0) decrease -= delta;
  }
  return <dl className="stocktake-totals">
    <div><dt>Đã kiểm</dt><dd>{counted}/{lines.length}</dd></div>
    <div><dt>SL lệch tăng</dt><dd>{number(increase)}</dd></div>
    <div><dt>SL lệch giảm</dt><dd>{number(decrease)}</dd></div>
    <div><dt>Chênh lệch ròng</dt><dd>{number(increase - decrease)}</dd></div>
    {valueVnd !== undefined && <div><dt>Giá trị lệch</dt><dd>{valueVnd === null ? '—' : formatStocktakeVnd(valueVnd)}</dd></div>}
  </dl>;
}

function StocktakeNote({ draft, accountId }: { draft: Detail; accountId: string }) {
  const cache = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(draft.note);
  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.PATCH('/api/v1/stocktakes/{id}/note', {
        params: { path: { id: draft.id } }, body: { expectedVersion: draft.version, note },
      });
      if (!data) throw new Error(error?.detail ?? 'Không lưu được ghi chú.');
      return data;
    },
    onSuccess: data => {
      cache.setQueryData(['stocktake-draft', accountId, data.id], data);
      void cache.invalidateQueries({ queryKey: ['stocktakes', accountId] });
      setEditing(false);
    },
  });
  return editing ? <form className="stocktake-stack" onSubmit={e => { e.preventDefault(); if (!save.isPending) save.mutate(); }}>
    <label className="field">Ghi chú phiếu<textarea maxLength={1000} disabled={save.isPending} value={note} onChange={e => setNote(e.target.value)} /></label>
    {save.error && <p role="alert" className="status-error">{save.error.message}</p>}
    <div className="actions">
      <button className="button" type="submit" disabled={save.isPending || note.trim() === draft.note}>Lưu ghi chú</button>
      <button className="text-link" type="button" disabled={save.isPending}
        onClick={() => { setEditing(false); setNote(draft.note); save.reset(); }}>Bỏ sửa</button>
    </div>
  </form> : <div className="actions"><p className="stocktake-note">Ghi chú: {draft.note || '—'}</p>
    {draft.canEditNote && <button className="text-link" type="button" onClick={() => setEditing(true)}>Sửa ghi chú</button>}
  </div>;
}

function StocktakePrint({ draft }: { draft: Detail }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild><button type="button" className="button secondary">In phiếu</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stocktake-print-dialog">
      <Dialog.Title>In phiếu {draft.code}</Dialog.Title>
      <Dialog.Description>Bản in từ dữ liệu đã lưu.</Dialog.Description>
      <article className="stocktake-print-sheet">
        <h2>Mya Cosmetics Store</h2>
        <h3>Phiếu kiểm kho {draft.code}</h3>
        <p>{stocktakeStatus[draft.status]} · {draft.creator} · {date.format(new Date(draft.createdAt))}</p>
        {draft.finalizedAt && <p>{draft.status === 'BALANCED' ? 'Ngày cân bằng: ' : 'Ngày hủy: '}{date.format(new Date(draft.finalizedAt))}</p>}
        <LineTable lines={draft.lines} />
        <StocktakeTotals lines={draft.lines} valueVnd={draft.valueVnd} />
        {draft.note && <p className="stocktake-note">Ghi chú: {draft.note}</p>}
      </article>
      <div className="actions">
        <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        <button type="button" className="button" onClick={() => window.print()}>In</button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

function DraftForm(props: Props & {
  onSaved: (id: string) => void; draft?: Detail; copied?: DraftLine[]; omitted?: string[];
}) {
  const [formParams] = useSearchParams();
  const recountSku = formParams.get('recount')?.slice(0, 100) ?? '';
  const [search, setSearch] = useState(recountSku);
  const [submitted, searchFor] = useState(recountSku);
  const [note, setNote] = useState(props.draft?.note ?? '');
  const [rows, setRows] = useState<DraftLine[]>(props.draft?.lines ?? props.copied ?? []);
  const [requestId] = useState(() => crypto.randomUUID());
  const [importRows, setImportRows] = useState<DraftLine[] | null>(null);
  const [importError, setImportError] = useState('');
  const [message, setMessage] = useState('');
  const [rebaselined, setRebaselined] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [importing, setImporting] = useState(false);
  const cache = useQueryClient();
  const template = useStocktakeTemplate();

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const leave = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!anchor || anchor.getAttribute('target') === '_blank' || anchor.hasAttribute('download')) return;
      if (!window.confirm('Phiếu có thay đổi chưa lưu. Bạn muốn rời trang?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leave, true);
    };
  }, [dirty]);

  const lookup = useQuery({
    queryKey: ['stocktake-lookup', props.accountId, submitted],
    enabled: submitted.length > 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/stocktake-products', { params: { query: { q: submitted } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tìm được SKU.');
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (body: DraftInput) => {
      const result = props.draft
        ? await api.PATCH('/api/v1/stocktakes/{id}', { params: { path: { id: props.draft.id } },
          body: { expectedVersion: props.draft.version, note: body.note, lines: body.lines } })
        : await api.POST('/api/v1/stocktakes', { body });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được phiếu.');
      return result.data;
    },
    onSuccess: data => {
      setDirty(false);
      cache.setQueryData(['stocktake-draft', props.accountId, data.id], data);
      void cache.invalidateQueries({ queryKey: ['stocktakes', props.accountId] });
      props.onSaved(data.id);
    },
  });

  function put(product: Omit<Item, 'unitId'> & Partial<Pick<Item, 'unitId'>>) {
    if (save.isPending || importing) return;
    const existing = rows.find(row => row.productId === product.id);
    if (!existing && rows.length >= 100) return;
    if (existing && stocktakeBasisChanged(existing, product)) {
      if (!window.confirm('Tồn đối chiếu hoặc đơn vị của ' + product.sku + ' đã đổi. Tồn từ ' + number(existing.onHand) + ' thành ' + number(product.onHand) +
        '. Xóa số đếm cũ để kiểm lại?')) return;
      setRows(current => current.map(row => row.productId === product.id ? toDraftLine(product) : row));
      setDirty(true);
      if (props.draft?.lines.some(row => row.productId === product.id && stocktakeBasisChanged(row, product))) {
        setRebaselined(current => [...new Set([...current, product.id])]);
        setMessage('Đã lấy tồn mới của ' + product.sku + '. Lưu tạm với số đếm trống, rồi mở lại phiếu và nhập số đếm mới.');
        return;
      }
    } else if (!existing) {
      setRows(current => [...current, toDraftLine(product)]);
      setDirty(true);
    }
    window.requestAnimationFrame(() => document.getElementById('stocktake-actual-' + product.id)?.focus());
  }

  async function previewImport(file: File) {
    if (importing || save.isPending) return;
    setImporting(true);
    setMessage('');
    setImportRows(null);
    setImportError('');
    try {
      const parsed = await readStocktakeXlsx(file);
      if (parsed.errors.length) throw new Error(parsed.errors.join('\n'));
      if (!parsed.lines.length) throw new Error('File không có dòng SKU để áp dụng.');
      const { data, error } = await api.POST('/api/v1/stocktake-import/preview', { body: { lines: parsed.lines } });
      if (!data) throw new Error(error?.detail ?? 'Không kiểm tra được dữ liệu Excel.');
      if (data.errors.length) throw new Error(data.errors.join('\n'));
      const incoming = data.items.map(item => ({ ...toDraftLine(item), actual: item.actual }));
      if (new Set([...rows, ...incoming].map(item => item.productId)).size > 100) {
        throw new Error('Sau khi nhập, phiếu vượt giới hạn 100 SKU.');
      }
      const stale = incoming.find(item => {
        const old = props.draft?.lines.find(row => row.productId === item.productId);
        return old && stocktakeBasisChanged(old, item);
      });
      if (stale) throw new Error('Tồn của ' + stale.sku + ' đã đổi. Hãy tìm lại SKU, lưu tạm với tồn mới rồi nhập lại file.');
      setImportRows(incoming);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Không đọc được file Excel.');
    } finally { setImporting(false); }
  }
  const frozen = save.isPending || importing || importRows !== null;
  return <div className="stocktake-stack">
    <section className="card">
      <h2>{props.draft ? 'Sửa phiếu ' + props.draft.code : 'Lập phiếu kiểm kho'}</h2>
      <p>Phiếu tạm không thay đổi tồn kho. Dòng chưa đếm để trống; nhập 0 nếu đã đếm và không còn hàng.</p>
      {props.copied && <p>Chỉ sao chép hàng; tồn đối chiếu là tồn hiện tại và số thực tế để trống.</p>}
      {!!props.omitted?.length && <p role="alert">Không thể sao chép các SKU sau: {props.omitted.join(', ')}.</p>}
      <div className="stocktake-pick">
        <form className="actions" onSubmit={event => { event.preventDefault(); const term = search.trim(); if (term === submitted) void lookup.refetch(); else searchFor(term); }}>
          <label className="field">Tìm theo mã, tên hoặc mã vạch
            <input type="search" value={search} maxLength={100} disabled={frozen} onChange={event => setSearch(event.target.value)} />
          </label>
          <button className="button secondary" type="submit" disabled={!search.trim() || frozen}>Tìm SKU</button>
        </form>
        {props.canCreateProduct && rows.length < 100 && !frozen && <ProductCreateDialog singleOnly catalog={productCatalog}
          canManageUnits={props.canManageUnits} canSeeSalePrice={props.canSeeSalePrice} canEditPrice={props.canEditPrice}
          canSeeSuppliers={props.canSeeSuppliers} onCreated={() => undefined} onSingleCreated={product => {
            if (product.baseUnit) put({ id: product.id, sku: product.sku, name: product.name,
              active: true, onHand: 0, version: 0, unit: product.baseUnit.name });
          }} />}
      </div>
      {submitted && (lookup.isPending ? <p role="status">Đang tìm SKU…</p>
        : lookup.isError ? <Retry message={lookup.error.message} retry={() => void lookup.refetch()} />
        : !lookup.data.length ? <p>Không tìm thấy SKU có đơn vị cơ bản.</p>
        : <ul className="stocktake-results" aria-label="Kết quả tìm SKU">{lookup.data.map(item => {
          const existing = rows.find(row => row.productId === item.id);
          const changed = existing && stocktakeBasisChanged(existing, item);
          return <li key={item.id}>
            <button className="button secondary" type="button"
              disabled={frozen || (rows.length >= 100 && !existing)}
              onClick={() => put(item)}>{item.sku} · {item.name}{changed && ' · Lấy tồn mới'}</button>
            {!item.active && ' Ngừng kinh doanh'}
          </li>;
        })}</ul>)}
    </section>
    <section className="card stocktake-stack" aria-label="Nhập số đếm Excel">
      <div className="actions">
        <button type="button" className="button secondary" disabled={template.isPending} onClick={() => template.mutate()}>Tải mẫu Excel</button>
        <label className="field">Nhập số đếm Excel<input type="file" accept=".xlsx" disabled={frozen}
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void previewImport(file); }} /></label>
      </div>
      {template.error && <p role="alert" className="status-error">{template.error.message}</p>}
      {importError && <p role="alert" className="status-error stocktake-note">{importError}</p>}
      {importing && <p role="status">Đang kiểm tra toàn bộ file…</p>}
      <Dialog.Root open={importRows !== null} onOpenChange={open => { if (!open) setImportRows(null); }}>
        {importRows && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stocktake-import-dialog">
          <Dialog.Title>Xem trước số đếm Excel</Dialog.Title>
          <Dialog.Description>{importRows.length} SKU hợp lệ. {importRows.filter(item => rows.some(row => row.productId === item.productId)).length} dòng đã có sẽ được ghi đè khi áp dụng. Chưa lưu phiếu và chưa đổi tồn.</Dialog.Description>
          <LineTable lines={importRows} />
          <div className="actions">
            <Dialog.Close asChild><button type="button" className="button secondary">Không áp dụng</button></Dialog.Close>
            <button type="button" className="button" onClick={() => {
              const byId = new Map(rows.map(row => [row.productId, row]));
              for (const row of importRows) byId.set(row.productId, row);
              setRows([...byId.values()]);
              setDirty(true);
              setMessage('Đã đưa số đếm Excel vào biểu mẫu. Chưa lưu phiếu.');
              setImportRows(null);
            }}>Áp dụng số đếm</button>
          </div>
        </Dialog.Content></Dialog.Portal>}
      </Dialog.Root>
    </section>
    <form className="card stocktake-stack" aria-busy={save.isPending} onSubmit={event => {
      event.preventDefault();
      if (!rows.length || frozen) return;
      save.mutate({ requestId, note, lines: rows.map(row => ({ productId: row.productId, version: row.version, actual: row.actual })) });
    }}>
      <LineTable lines={rows} readonlyIds={rebaselined} {...(!frozen ? {
        change: (id: string, value: number | null) => {
          setRows(current => current.map(row => row.productId === id ? { ...row, actual: value } : row));
          setDirty(true);
        },
        remove: (id: string) => { setRows(current => current.filter(row => row.productId !== id)); setDirty(true); },
      } : {})} />
      <StocktakeTotals lines={rows} />
      <p>{rows.length}/100 SKU · {rows.filter(row => row.actual === null).length} chưa kiểm</p>
      <label className="field">Ghi chú<textarea maxLength={1000} value={note} disabled={frozen} onChange={e => { setNote(e.target.value); setDirty(true); }} /></label>
      {message && <p role="status">{message}</p>}
      {save.error && <p className="status-error" role="alert">{save.error.message}</p>}
      <div className="actions">
        <button type="submit" className="button" disabled={!rows.length || frozen}>{save.isPending ? 'Đang lưu…' : 'Lưu tạm'}</button>
        {!save.isPending && <Link to={props.draft ? stocktakesPath + '?draft=' + props.draft.id : stocktakesPath}>Về danh sách phiếu</Link>}
      </div>
    </form>
  </div>;
}

function LineTable({ lines, change, remove, readonlyIds = [], canViewProduct = false }: { lines: DraftLine[];
  readonlyIds?: string[]; canViewProduct?: boolean;
  change?: (id: string, actual: number | null) => void; remove?: (id: string) => void }) {
  if (!lines.length) return <p>Chưa thêm SKU vào phiếu.</p>;
  return <div className="table-scroll" role="region" aria-label="Các dòng kiểm kho có thể cuộn" tabIndex={0}>
    <table className="data-table stocktake-lines"><thead><tr>
      <th scope="col">Mã SKU</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
      <th scope="col">Tồn đối chiếu</th><th scope="col">Thực tế</th><th scope="col">SL lệch</th>
      {remove && <th scope="col">Thao tác</th>}
    </tr></thead><tbody>{lines.map(row => <tr key={row.productId}>
      <th scope="row">{canViewProduct && row.currentSku ? <Link to={'/products?q=' + encodeURIComponent(row.currentSku) + '&inspect=' + row.productId}>{row.sku}</Link> : row.sku}</th><td>{row.name}{!row.active && <small> · Ngừng kinh doanh</small>}</td>
      <td>{row.unit}</td><td>{number(row.onHand)}</td>
      <td>{change ? <input type="number" id={'stocktake-actual-' + row.productId}
        disabled={readonlyIds.includes(row.productId)} aria-label={'Thực tế ' + row.sku} placeholder="Chưa kiểm" min="0" max="2147483647" step="1"
        value={row.actual ?? ''} onChange={e => change(row.productId, e.target.value === '' ? null : e.target.valueAsNumber)} />
        : row.actual === null ? 'Chưa kiểm' : number(row.actual)}</td>
      <td>{row.actual === null ? '—' : number(row.actual - row.onHand)}</td>
      {remove && <td><button type="button" className="text-link" aria-label={'Bỏ dòng ' + row.sku}
        onClick={() => remove(row.productId)}>Bỏ dòng</button></td>}
    </tr>)}</tbody></table>
  </div>;
}

function Retry({ message, retry }: { message: string; retry: () => void }) {
  return <div><p className="status-error" role="alert">{message}</p>
    <button type="button" className="button secondary" onClick={retry}>Thử lại</button></div>;
}
