import { stocktakeHref, stocktakeListParams } from './stocktake-navigation.js';
import {PrintSnapshotLinks} from '../common-files/PrintSnapshotLinks.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoreMenu } from '../../app/MoreMenu.js';
import { useSession } from '../../app/session.js';
import { ProductThumb } from '../products/ProductPhotos.js';
import { StocktakeCategoryPicker } from './StocktakeCategoryPicker.js';
import { ProductCreateDialog } from '../products/ProductCreateDialog.js';
import { productCatalog } from '../products/product-catalog.js';
import { StocktakeFinalize } from './StocktakeFinalize.js';
import { StocktakeDirectory, stocktakeStatus, stocktakeDate as date, stocktakeNumber as numberFormat, formatStocktakeVnd } from './StocktakeDirectory.js';
import { StocktakeExport, useStocktakeTemplate } from './StocktakeFiles.js';
import { readStocktakeXlsx } from './stocktake-xlsx.js';
import '../receiving/receipt-entry.css';
import './stocktake.css';

export const stocktakesPath = '/inventory/stocktakes';
type Item = components['schemas']['StocktakeSearchItem'];
type Detail = components['schemas']['StocktakeDetail'];
type Line = Detail['lines'][number];
type DraftLine = Pick<Line, 'productId' | 'sku' | 'name' | 'unit' | 'active' | 'onHand' | 'version' | 'actual'> & Partial<Pick<Line, 'currentSku' | 'unitId' | 'unitCost' | 'basisChanged'>>;
type DraftInput = components['schemas']['StocktakeDraftInput'];
type Props = { accountId: string; canCreate: boolean; canCreateProduct: boolean; canManageUnits: boolean;
  canSeeSalePrice: boolean; canEditPrice: boolean; canSeeSuppliers: boolean; canViewProduct: boolean;
  canPrint: boolean; canExport: boolean; canBalance: boolean; canSnapshotPrint?: boolean };
const number = (value: number) => numberFormat.format(value);

export function Stocktakes(props: Props) {
  const [params, update] = useSearchParams();
  const editing = params.get('edit');
  const copying = props.canCreate ? params.get('copy') : null;
  const creating = params.get('new') === '1' && props.canCreate;
  const onSaved = (id: string, complete: boolean) => {
    const next = stocktakeListParams(params, id);
    if (complete) next.set('balance', '1');
    update(next, { replace: true });
  };
  return editing ? <EditDraft key={editing} {...props} id={editing} onSaved={onSaved} />
    : copying ? <CopyDraft key={copying} {...props} id={copying} onSaved={onSaved} />
    : creating ? <DraftForm key="new" {...props} onSaved={onSaved} />
    : <StocktakeDirectory accountId={props.accountId} canCreate={props.canCreate} canExport={props.canExport} canManageGoods={props.canManageUnits}
      detail={id => <DraftDetail key={id} id={id} {...props} />} />;
}

function FormBar({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  const [params]=useSearchParams();
  return <header className="work-bar">
    <Link to={back ?? stocktakeHref(params)} className="button secondary list-toolbar-icon-button" aria-label="Quay lại" title="Quay lại kiểm kho"><ListToolbarIcon name="back" /></Link>
    <h1>{title}</h1>{children}</header>;
}

function FormState({ title, children }: { title: string; children: ReactNode }) {
  return <div className="work-page"><FormBar title={title} />
    <div className="work-body"><section className="work-frame"><div className="work-state">{children}</div></section></div></div>;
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

function EditDraft(props: Props & { id: string; onSaved: (id: string, complete: boolean) => void }) {
  const [params]=useSearchParams();
  const query = useDraft(props.id, props.accountId);
  if (query.isPending) return <FormState title="Kiểm kho"><p role="status">Đang tải phiếu…</p></FormState>;
  if (query.isError) return <FormState title="Kiểm kho"><Retry message={query.error.message} retry={() => void query.refetch()} /></FormState>;
  if (!query.data.canEdit) return <FormState title="Kiểm kho"><p role="alert">Phiếu này không thể sửa.</p>
    <Link className="button secondary" to={stocktakeHref(params,{draft:props.id})}>Mở chi tiết phiếu</Link></FormState>;
  return <DraftForm {...props} draft={query.data} />;
}

function CopyDraft(props: Props & { id: string; onSaved: (id: string, complete: boolean) => void }) {
  const query = useQuery({
    queryKey: ['stocktake-copy', props.accountId, props.id],
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/stocktakes/{id}/copy-candidate', { params: { path: { id: props.id } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được hàng để sao chép.');
      return data;
    },
  });
  if (query.isPending) return <FormState title="Kiểm kho"><p role="status">Đang đọc tồn hiện tại của hàng trong phiếu…</p></FormState>;
  if (query.isError) return <FormState title="Kiểm kho"><Retry message={query.error.message} retry={() => void query.refetch()} /></FormState>;
  return <DraftForm {...props} copied={query.data.lines.map(line => toDraftLine(line))} omitted={query.data.omittedSkus} />;
}

const lookupPageSize = 30;
const stocktakeBasisChanged = (old: DraftLine, next: { version: number; unitId?: string }) =>
  old.version !== next.version || (!!old.unitId && !!next.unitId && old.unitId !== next.unitId);

function toDraftLine(product: Omit<Item, 'unitId'> & Partial<Pick<Item, 'unitId'>>): DraftLine {
  return { productId: product.id, sku: product.sku, name: product.name, active: product.active,
    ...(product.unitId ? { unitId: product.unitId } : {}), unit: product.unit, onHand: product.onHand, version: product.version, actual: null, ...(product.unitCost!==undefined?{unitCost:product.unitCost}:{}) };
}

function DraftDetail({ id, accountId, canExport, canPrint, canSnapshotPrint, canViewProduct }: Pick<Props, 'accountId' | 'canExport' | 'canPrint' | 'canSnapshotPrint' | 'canViewProduct'> & { id: string }) {
  const [params]=useSearchParams();
  const query = useDraft(id, accountId);
  const [search, setSearch] = useState('');
  if (query.isPending) return <p role="status">Đang tải chi tiết phiếu…</p>;
  if (query.isError) return <Retry message={query.error.message} retry={() => void query.refetch()} />;
  const draft = query.data;
  const snapshot = canPrint && canSnapshotPrint && draft.status === 'BALANCED';
  const term = fold(search);
  const visible = draft.lines.filter(row => fold(row.sku + ' ' + row.name).includes(term));
  return <section className="work-detail" aria-label="Chi tiết phiếu kiểm kho">
    <div className="work-detail-head">
      <h2>{draft.code}</h2><span className={'stocktake-status ' + draft.status}>{stocktakeStatus[draft.status]}</span>
    </div>
    <dl className="work-facts">
      <div><dt>Người tạo</dt><dd>{draft.creator}</dd></div>
      <div><dt>Ngày tạo</dt><dd>{date.format(new Date(draft.createdAt))}</dd></div>
      {draft.finalizedAt && <div><dt>{draft.status === 'BALANCED' ? 'Ngày cân bằng' : 'Ngày hủy'}</dt>
        <dd>{date.format(new Date(draft.finalizedAt))}</dd></div>}
      {draft.finalizedByName && draft.status === 'BALANCED' && <div><dt>Người cân bằng</dt><dd>{draft.finalizedByName}</dd></div>}
      {draft.cancelReason && <div><dt>Lý do hủy</dt><dd>{draft.cancelReason}</dd></div>}
    </dl>
    {draft.lines.length > 1 && <label className="field work-detail-search">Tìm hàng trong phiếu<input type="search" maxLength={100}
      value={search} onChange={e => setSearch(e.target.value)} /></label>}
    {visible.length ? <LineTable lines={visible} canViewProduct={canViewProduct} frame="work-inset" showCost={canExport&&draft.status==='DRAFT'} />
      : <p>Không có hàng khớp với nội dung tìm.</p>}
    <StocktakeTotals lines={draft.lines} {...(canExport ? (draft.status==='DRAFT'?{estimateVnd:draft.estimateValueVnd??null}:{valueVnd:draft.valueVnd}) : {})} />
    <StocktakeNote key={draft.id + ':' + draft.version} draft={draft} accountId={accountId} />
    {snapshot && <PrintSnapshotLinks kind="STOCKTAKE" id={draft.id} revision={draft.version} />}
    <div className="work-detail-actions">
      {(draft.canBalance || draft.canCancel) && <StocktakeFinalize key={id + ':' + draft.version} draft={draft} accountId={accountId} />}
      {draft.canEdit && <Link className="button secondary" to={stocktakeHref(params,{edit:draft.id})}>Sửa phiếu tạm</Link>}
      {draft.canCopy && <Link className="button secondary" to={stocktakeHref(params,{copy:draft.id})}>Sao chép</Link>}
      {canExport && <StocktakeExport id={draft.id} />}
      {canPrint && !snapshot && <StocktakePrint draft={draft} />}
    </div>
  </section>;
}

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();

function estimate(lines:DraftLine[]){
  const counted=lines.filter(row=>row.actual!==null&&Number.isInteger(row.actual));
  if(!counted.length)return null;
  let scaled=0n;
  for(const row of counted){
    const delta=row.actual!-row.onHand;
    if(!delta)continue;
    if(row.unitCost==null)return null;
    const [whole,fraction='']=row.unitCost.split('.');
    if(!/^\d{1,12}$/u.test(whole??'')||!/^\d{0,6}$/u.test(fraction))return null;
    scaled+=(BigInt(whole!)*1_000_000n+BigInt(fraction.padEnd(6,'0')))*BigInt(delta);
  }
  const magnitude=scaled<0n?-scaled:scaled;
  return (scaled<0n?'-':'')+(magnitude/1_000_000n)+'.'+String(magnitude%1_000_000n).padStart(6,'0');
}
function StocktakeTotals({ lines, valueVnd,estimateVnd, children }: { lines: DraftLine[]; valueVnd?: string | null;estimateVnd?:string|null; children?: ReactNode }) {
  let increase = 0;
  let decrease = 0;
  let counted = 0;
  let actual = 0;
  for (const row of lines) {
    if (row.actual === null || !Number.isInteger(row.actual)) continue;
    counted++;
    actual += row.actual;
    const delta = row.actual - row.onHand;
    if (delta > 0) increase += delta;
    if (delta < 0) decrease -= delta;
  }
  return <dl className="work-totals">
    {children}
    <div><dt>Tổng SL thực tế</dt><dd>{counted ? number(actual) : '—'}</dd></div>
    <div><dt>Đã kiểm</dt><dd>{counted}/{lines.length}</dd></div>
    <div><dt>SL lệch tăng</dt><dd>{number(increase)}</dd></div>
    <div><dt>SL lệch giảm</dt><dd>{number(decrease)}</dd></div>
    <div><dt>Tổng chênh lệch</dt><dd>{number(increase - decrease)}</dd></div>
    {estimateVnd!==undefined&&<div><dt>Giá trị lệch tạm tính</dt><dd>{estimateVnd===null?'—':formatStocktakeVnd(estimateVnd)}</dd></div>}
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

function StocktakePrint({ draft, icon = false }: { draft: Detail; icon?: boolean }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>{icon ? <button type="button" className="button secondary list-toolbar-icon-button" aria-label="In phiếu đã lưu" title="In phiếu đã lưu"><ListToolbarIcon name="print" /></button>
      : <button type="button" className="button secondary">In phiếu</button>}</Dialog.Trigger>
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
      <div className="dialog-foot">
        <Dialog.Close asChild><button type="button" className="button secondary">Đóng</button></Dialog.Close>
        <button type="button" className="button" onClick={() => window.print()}>In</button>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}

function DraftForm(props: Props & {
  onSaved: (id: string, complete: boolean) => void; draft?: Detail; copied?: DraftLine[]; omitted?: string[];
}) {
  const [formParams] = useSearchParams();
  const recountSku = formParams.get('recount')?.slice(0, 100) ?? '';
  const [search, setSearch] = useState(recountSku);
  const [submitted, searchFor] = useState(recountSku);
  const [submittedCategory,setSubmittedCategory]=useState('');
  const [recent,setRecent]=useState<string[]>([]);
  const session = useSession();
  const [now] = useState(() => new Date());
  const [view, setView] = useState<View>({ photos: false, tabs: true, newestFirst: true, keepFinding: false });
  const [viewTab, setViewTab] = useState<'show' | 'other'>('show');
  const [sideOpen, setSideOpen] = useState(true);
  /** Giữ nguyên các dòng lúc bấm tab, để dòng đang gõ không biến mất khi đổi nhóm. */
  const [shown, setShown] = useState<{ tab: LineTab; ids: string[] }>({ tab: 'all', ids: [] });
  const [finding, setFinding] = useState(recountSku.length > 0);
  const searchBox = useRef<HTMLDivElement>(null);
  const createProduct = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    if (!finding) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !searchBox.current?.contains(event.target)) setFinding(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [finding]);
  // Gõ tới đâu tìm tới đó; Enter thì tìm ngay.
  useEffect(() => {
    const term = search.trim();
    if (term === submitted) return;
    const timer = window.setTimeout(() => { searchFor(term); setFinding(term.length > 0); }, 250);
    return () => window.clearTimeout(timer);
  }, [search, submitted]);
  const categories=useQuery({
    queryKey:['stocktake-categories',props.accountId],
    queryFn:async({signal})=>{
      const {data,error}=await api.GET('/api/v1/stocktakes',{params:{query:{pageSize:10}},signal});
      if(!data)throw new Error(error?.detail??'Không tải được nhóm hàng.');
      return data.categories;
    },
  });
  const lookup = useInfiniteQuery({
    queryKey: ['stocktake-lookup', props.accountId, submitted,submittedCategory],
    enabled: submitted.length > 0||!!submittedCategory,
    initialPageParam: 1,
    getNextPageParam: (last: Item[], _pages: Item[][], page: number) => last.length === lookupPageSize ? page + 1 : undefined,
    queryFn: async ({ signal, pageParam }) => {
      const { data, error } = await api.GET('/api/v1/stocktake-products', { params: { query: { q: submitted, page: pageParam, ...(submittedCategory?{categoryId:submittedCategory}:{}) } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tìm được SKU.');
      return data;
    },
  });
  const found = lookup.data?.pages.flat() ?? [];
  const save = useMutation({
    mutationFn: async ({ body }: { body: DraftInput; complete: boolean }) => {
      const result = props.draft
        ? await api.PATCH('/api/v1/stocktakes/{id}', { params: { path: { id: props.draft.id } },
          body: { expectedVersion: props.draft.version, note: body.note, lines: body.lines } })
        : await api.POST('/api/v1/stocktakes', { body });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được phiếu.');
      return result.data;
    },
    onSuccess: (data, { complete }) => {
      setDirty(false);
      cache.setQueryData(['stocktake-draft', props.accountId, data.id], data);
      void cache.invalidateQueries({ queryKey: ['stocktakes', props.accountId] });
      props.onSaved(data.id, complete);
    },
  });

  function put(product: Omit<Item, 'unitId'> & Partial<Pick<Item, 'unitId'>>) {
    if (save.isPending || importing) return;
    if (!view.keepFinding) setFinding(false);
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
    if (shown.tab !== 'all') setShown({ tab: 'all', ids: [] });
    if (!view.keepFinding) window.requestAnimationFrame(() => document.getElementById('stocktake-actual-' + product.id)?.focus());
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
  const uncounted = rows.filter(row => row.actual === null);
  function submit(complete: boolean) {
    if (!rows.length || frozen) return;
    if (complete && uncounted.length) {
      setMessage('Còn ' + uncounted.length + ' SKU chưa kiểm. Nhập đủ số thực tế rồi mới hoàn thành.');
      if (view.tabs) setShown({ tab: 'uncounted', ids: uncounted.map(row => row.productId) });
      window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.stocktake-entry input[id^="stocktake-actual-"]:not(:disabled)')?.focus());
      return;
    }
    save.mutate({ complete, body: { requestId, note, lines: rows.map(row => ({ productId: row.productId, version: row.version, actual: row.actual })) } });
  }
  const numbered = rows.map((row, index) => ({ row, order: index + 1 }));
  const listed = shown.tab === 'all' ? numbered : numbered.filter(({ row }) => shown.ids.includes(row.productId));
  if (view.newestFirst) listed.reverse();
  const categoryName = categories.data?.find(row => row.id === submittedCategory)?.name;
  const recentLines = recent.flatMap(id => rows.filter(row => row.productId === id && row.actual !== null));
  const excelTools = <>
    <label className="button secondary file-button"><ListToolbarIcon name="import" /> Chọn file dữ liệu<input type="file" className="sr-only" aria-label="Nhập số đếm Excel" accept=".xlsx" disabled={frozen}
      onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void previewImport(file); }} /></label>
    <button type="button" className="button secondary" disabled={template.isPending} onClick={() => template.mutate()}><ListToolbarIcon name="export" /> Tải mẫu Excel</button>
  </>;
  return <div className="work-page receipt-entry stocktake-entry" data-side-closed={!sideOpen || undefined}>
    <FormBar title="Kiểm kho" back={stocktakeHref(formParams,props.draft?{draft:props.draft.id}:{})}>
      <div ref={searchBox} className="list-search stocktake-search" onKeyDown={event => {
        if (event.key === 'Escape' && finding) { event.preventDefault(); setFinding(false); }
      }}>
        <form role="search" onSubmit={event => { event.preventDefault(); const term = search.trim(); if (!term && !submittedCategory) return; setFinding(true); if (term === submitted) void lookup.refetch(); else searchFor(term); }}>
          <label className="field list-search-field"><span className="sr-only">Tìm theo mã, tên hoặc mã vạch</span>
            <ListToolbarIcon name="search" />
            <input type="search" value={search} maxLength={100} autoComplete="off" placeholder="Tìm hàng hóa theo mã, tên hoặc mã vạch" disabled={frozen}
              onFocus={() => { if (submitted || submittedCategory) setFinding(true); }} onChange={event => setSearch(event.target.value)} />
          </label>
        </form>
        <div className="stocktake-search-tools">
          <StocktakeCategoryPicker categories={categories.data ?? []} value={submittedCategory} disabled={frozen || categories.isPending}
            failed={categories.isError} onRetry={() => void categories.refetch()} onApply={id => { setSubmittedCategory(id); setFinding(!!id || submitted.length > 0); }} />
          {props.canCreateProduct && rows.length < 100 && !frozen && <ProductCreateDialog singleOnly catalog={productCatalog}
            launcher={{ button: <button ref={createProduct} type="button" className="stocktake-search-tool" aria-label="Tạo hàng hóa" title="Tạo hàng hóa"><ListToolbarIcon name="plus" /></button>,
              restoreFocus: () => createProduct.current?.focus() }}
            canManageUnits={props.canManageUnits} canSeeSalePrice={props.canSeeSalePrice} canEditPrice={props.canEditPrice}
            canSeeSuppliers={props.canSeeSuppliers} onCreated={() => undefined} onSingleCreated={product => {
              if (product.baseUnit) put({ id: product.id, sku: product.sku, name: product.name,
                active: true, onHand: 0, version: 0, unit: product.baseUnit.name });
            }} />}
        </div>
        {finding && (submitted||submittedCategory) && <div className="list-toolbar-popover receipt-entry-results">
          {submittedCategory && <div className="stocktake-results-filter"><span>Nhóm hàng: <strong>{categoryName ?? 'Nhóm đã chọn'}</strong></span>
            <button type="button" className="text-link" onClick={() => { setSubmittedCategory(''); setFinding(submitted.length > 0); }}>Bỏ lọc nhóm</button></div>}
          {lookup.isPending ? <p role="status">Đang tìm hàng…</p>
          : lookup.isError && !lookup.isFetchNextPageError ? <Retry message={lookup.error.message} retry={() => void lookup.refetch()} />
          : !found.length ? <p>Không tìm thấy hàng có đơn vị cơ bản.</p>
          : <><ul aria-label="Kết quả tìm SKU">{found.map(item => {
            const existing = rows.find(row => row.productId === item.id);
            const changed = existing && stocktakeBasisChanged(existing, item);
            return <li key={item.id}>
              <button type="button" className="stocktake-result" disabled={frozen || (rows.length >= 100 && !existing)} onClick={() => put(item)}>
                {view.photos && props.canViewProduct && <ProductThumb productId={item.id} />}
                <span><strong>{item.name}</strong>
                  <span className="stocktake-result-facts"><span>{item.sku}</span>
                    {props.canSeeSalePrice&&item.salePriceVnd!==undefined&&<span>Giá: {item.salePriceVnd===null?'—':formatStocktakeVnd(item.salePriceVnd)}</span>}</span>
                  <span className="stocktake-result-facts"><span>Tồn: {number(item.onHand)} {item.unit}</span>
                    {!item.active && <span>Ngừng kinh doanh</span>}{changed && <span>Lấy tồn mới</span>}</span></span>
                {existing && !changed && <span className="stocktake-result-added"><ListToolbarIcon name="check" /><span className="sr-only">Đã có trong phiếu</span></span>}
              </button>
            </li>;
          })}</ul>
            {lookup.isFetchNextPageError && <p role="alert" className="status-error">{lookup.error.message}</p>}
            {lookup.hasNextPage && <button type="button" className="text-link" disabled={lookup.isFetchingNextPage}
              onClick={() => void lookup.fetchNextPage()}>{lookup.isFetchingNextPage ? 'Đang tải…' : 'Xem thêm (đang hiện ' + found.length + ' SKU)'}</button>}
          </>}</div>}
      </div>
      <div className="work-bar-actions">
        {rows.length > 0 && <MoreMenu label="Nhập số đếm từ Excel" icon="import">{excelTools}</MoreMenu>}
        {props.draft && props.canPrint && <StocktakePrint draft={props.draft} icon />}
        <MoreMenu label="Tùy chọn hiển thị" icon="eye" keepOpen>
          <div className="stocktake-options"><h2>Tùy chọn hiển thị</h2>
            <div className="stocktake-tabs">{([['show', 'Hiển thị'], ['other', 'Khác']] as const).map(([key, label]) =>
              <button key={key} type="button" aria-pressed={viewTab === key} onClick={() => setViewTab(key)}>{label}</button>)}</div>
            {viewTab === 'show' ? <>
              {props.canViewProduct && <label>Ảnh hàng hóa<input type="checkbox" role="switch" checked={view.photos} onChange={e => setView({ ...view, photos: e.target.checked })} /></label>}
              <label>Chế độ lọc<input type="checkbox" role="switch" checked={view.tabs} onChange={e => { setView({ ...view, tabs: e.target.checked }); setShown({ tab: 'all', ids: [] }); }} /></label>
              <div role="group" aria-label="Sắp xếp thứ tự hàng hóa">Sắp xếp thứ tự hàng hóa<span className="stocktake-order">
                <button type="button" aria-pressed={view.newestFirst} aria-label="Hàng mới thêm ở trên" title="Hàng mới thêm ở trên" onClick={() => setView({ ...view, newestFirst: true })}><ListToolbarIcon name="arrowUp" /></button>
                <button type="button" aria-pressed={!view.newestFirst} aria-label="Hàng mới thêm ở dưới" title="Hàng mới thêm ở dưới" onClick={() => setView({ ...view, newestFirst: false })}><ListToolbarIcon name="arrowDown" /></button></span></div>
            </> : <label>Chọn nhiều hàng hóa<input type="checkbox" role="switch" checked={view.keepFinding} onChange={e => setView({ ...view, keepFinding: e.target.checked })} /></label>}
          </div>
        </MoreMenu>
        <MoreMenu label="Lưu ý khi kiểm kho" icon="info" keepOpen>
          <ul className="stocktake-hints"><li>Dòng chưa đếm để trống. Nhập 0 nếu đã đếm và không còn hàng.</li>
            <li>Mỗi phiếu tối đa 100 SKU.</li><li>Phiếu tạm không thay đổi tồn kho.</li></ul>
        </MoreMenu>
      </div>
    </FormBar>
    <form className="work-body" aria-busy={save.isPending} onSubmit={event => {
      event.preventDefault();
      submit(event.nativeEvent instanceof SubmitEvent && (event.nativeEvent.submitter as HTMLButtonElement | null)?.value === 'complete');
    }}>
      <section className="work-frame receipt-entry-lines" aria-label="Dòng kiểm kho">
        {view.tabs && rows.length > 0 && <div className="stocktake-tabs" role="group" aria-label="Lọc dòng kiểm">{(Object.keys(lineTabs) as LineTab[]).map(tab => {
          const ids = rows.filter(row => lineTabs[tab].match(row)).map(row => row.productId);
          return <button key={tab} type="button" aria-pressed={shown.tab === tab} onClick={() => setShown({ tab, ids })}>{lineTabs[tab].label} ({ids.length})</button>;
        })}</div>}
        {props.copied && <p className="work-notice">Chỉ sao chép hàng; tồn đối chiếu là tồn hiện tại và số thực tế để trống.</p>}
        {!!props.omitted?.length && <p className="work-notice" data-tone="error" role="alert">Không thể sao chép các SKU sau: {props.omitted.join(', ')}.</p>}
        {template.error && <p className="work-notice" data-tone="error" role="alert">{template.error.message}</p>}
        {importError && <p className="work-notice stocktake-note" data-tone="error" role="alert">{importError}</p>}
        {importing && <p className="work-notice" role="status">Đang kiểm tra toàn bộ file…</p>}
        {message && <p className="work-notice" role="status">{message}</p>}
        {!rows.length ? <div className="work-state"><p><strong>Thêm hàng hóa từ file Excel</strong></p>
          <p>Hoặc tìm và chọn hàng ở ô phía trên.</p><div className="stocktake-import">{excelTools}</div></div>
          : <EntryTable lines={listed} total={rows.length} photos={view.photos && props.canViewProduct} canViewProduct={props.canViewProduct} showValue={props.canExport} readonlyIds={rebaselined} disabled={frozen}
            change={(id, value) => {
              setMessage('');
              setRows(current => current.map(row => row.productId === id ? { ...row, actual: value } : row));
              setDirty(true);
              setRecent(previous=>value!==null&&Number.isInteger(value)?[id,...previous.filter(item=>item!==id)]:previous.filter(item=>item!==id));
            }}
            remove={id => { setRows(current => current.filter(row => row.productId !== id)); setDirty(true); }} />}
      </section>
      <button type="button" className="filter-handle stocktake-side-handle" aria-label={sideOpen ? 'Thu gọn thông tin phiếu' : 'Mở thông tin phiếu'} title={sideOpen ? 'Thu gọn thông tin phiếu' : 'Mở thông tin phiếu'}
        aria-expanded={sideOpen} onClick={() => setSideOpen(open => !open)}><ListToolbarIcon name={sideOpen ? 'chevronRight' : 'chevronLeft'} /></button>
      <section className="work-frame receipt-entry-side" aria-label="Thông tin phiếu kiểm kho">
        <div className="receipt-entry-fields">
          <div className="stocktake-author"><span><ListToolbarIcon name="user" /> {props.draft?.creator ?? session.data?.displayName ?? '—'}</span>
            <time>{date.format(props.draft ? new Date(props.draft.createdAt) : now)}</time></div>
          <StocktakeTotals lines={rows} {...(props.canExport?{estimateVnd:estimate(rows)}:{})}>
            <div><dt>Mã kiểm kho</dt><dd>{props.draft?.code ?? <span className="stocktake-auto">Mã phiếu tự động</span>}</dd></div>
            <div><dt>Trạng thái</dt><dd>Phiếu tạm</dd></div>
          </StocktakeTotals>
          <label className="field"><span className="sr-only">Ghi chú</span><textarea rows={3} maxLength={1000} placeholder="Ghi chú" value={note} disabled={frozen} onChange={e => { setNote(e.target.value); setDirty(true); }} /></label>
          <section className="stocktake-recent" aria-label="Kiểm gần đây"><h2>Kiểm gần đây</h2>
            {recentLines.length ? <ul>{recentLines.map(line => <li key={line.productId}><ListToolbarIcon name="copy" /><span>{line.name} ({number(line.actual!)})</span></li>)}</ul>
              : <p className="work-hint">Chưa nhập số đếm trong phiếu này.</p>}
          </section>
        </div>
        <div className="receipt-entry-foot">
          {save.error && <p className="status-error" role="alert">{save.error.message}</p>}
          <div className="receipt-entry-submit stocktake-submit">
            <button type="submit" className="button" disabled={!rows.length || frozen}><ListToolbarIcon name="save" /> {save.isPending && !save.variables.complete ? 'Đang lưu…' : 'Lưu tạm'}</button>
            {props.canBalance && <button type="submit" value="complete" className="button stocktake-complete" disabled={!rows.length || frozen}><ListToolbarIcon name="check" /> {save.isPending && save.variables.complete ? 'Đang lưu…' : 'Hoàn thành'}</button>}
          </div>
        </div>
      </section>
    </form>
    <Dialog.Root open={importRows !== null} onOpenChange={open => { if (!open) setImportRows(null); }}>
      {importRows && <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content stocktake-import-dialog">
        <Dialog.Title>Xem trước số đếm Excel</Dialog.Title>
        <Dialog.Description>{importRows.length} SKU hợp lệ. {importRows.filter(item => rows.some(row => row.productId === item.productId)).length} dòng đã có sẽ được ghi đè khi áp dụng. Chưa lưu phiếu và chưa đổi tồn.</Dialog.Description>
        <LineTable lines={importRows} />
        <div className="dialog-foot">
          <Dialog.Close asChild><button type="button" className="button secondary">Không áp dụng</button></Dialog.Close>
          <button type="button" className="button" onClick={() => {
            const byId = new Map(rows.map(row => [row.productId, row]));
            for (const row of importRows) byId.set(row.productId, row);
            setRows([...byId.values()]);
            setRecent(previous=>[...importRows.filter(row=>row.actual!==null).map(row=>row.productId).reverse(),...previous.filter(id=>!importRows.some(row=>row.productId===id))]);
            setDirty(true);
            setMessage('Đã đưa số đếm Excel vào biểu mẫu. Chưa lưu phiếu.');
            setImportRows(null);
          }}>Áp dụng số đếm</button>
        </div>
      </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
  </div>;
}

type View = { photos: boolean; tabs: boolean; newestFirst: boolean; keepFinding: boolean };
type LineTab = 'all' | 'match' | 'diff' | 'uncounted';
const lineTabs: Record<LineTab, { label: string; match: (row: DraftLine) => boolean }> = {
  all: { label: 'Tất cả', match: () => true },
  match: { label: 'Khớp', match: row => row.actual === row.onHand },
  diff: { label: 'Lệch', match: row => row.actual !== null && row.actual !== row.onHand },
  uncounted: { label: 'Chưa kiểm', match: row => row.actual === null },
};
const deltaTone = (row: DraftLine) => row.actual === null || row.actual === row.onHand ? undefined : row.actual > row.onHand ? 'up' : 'down';

/** Bảng nhập số đếm; số thứ tự theo lúc thêm hàng, không đổi khi lọc hay đảo chiều. */
function EntryTable({ lines, total, photos, canViewProduct, showValue, readonlyIds, disabled, change, remove }: {
  lines: { row: DraftLine; order: number }[]; total: number; photos: boolean; canViewProduct: boolean; showValue: boolean; readonlyIds: string[]; disabled: boolean;
  change: (id: string, actual: number | null) => void; remove: (id: string) => void;
}) {
  return <><div className="work-scroll" role="region" aria-label="Các dòng kiểm kho có thể cuộn" tabIndex={0}>
    <table className="work-table stocktake-lines"><thead><tr>
      <th scope="col"><span className="sr-only">Thao tác</span></th><th scope="col" className="numeric">STT</th>{photos && <th scope="col">Ảnh</th>}
      <th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th><th scope="col" className="numeric">Tồn kho</th>
      <th scope="col" className="numeric">Thực tế</th><th scope="col" className="numeric">SL lệch</th>{showValue && <th scope="col" className="numeric">Giá trị lệch</th>}
    </tr></thead><tbody>{lines.map(({ row, order }) => {
      const value = estimate([row]);
      return <tr key={row.productId}>
        <td className="receipt-entry-remove"><button type="button" disabled={disabled} aria-label={'Bỏ dòng ' + row.sku} title="Bỏ dòng" onClick={() => remove(row.productId)}><ListToolbarIcon name="trash" /></button></td>
        <td className="numeric receipt-entry-order">{order}</td>
        {photos && <td className="stocktake-photo"><ProductThumb productId={row.productId} /></td>}
        <th scope="row" className="stocktake-sku">{canViewProduct ? <Link className="text-link" target="_blank" rel="noreferrer" to={'/products?q=' + encodeURIComponent(row.currentSku ?? row.sku) + '&inspect=' + row.productId}>{row.sku}</Link> : row.sku}</th>
        <td className="receipt-entry-name work-wide work-line-name">{row.name}{!row.active && <small> · Ngừng kinh doanh</small>}{row.basisChanged?<small> · Tồn hoặc đơn vị đã thay đổi, cần đối chiếu lại</small>:showValue&&row.unitCost==null&&<small> · Chưa có giá vốn</small>}</td>
        <td className="receipt-entry-unit">{row.unit}</td><td className="numeric" data-label="Tồn kho">{number(row.onHand)}</td>
        <td className="numeric" data-label="Thực tế"><input type="number" id={'stocktake-actual-' + row.productId}
          disabled={disabled || readonlyIds.includes(row.productId)} aria-label={'Thực tế ' + row.sku} placeholder="Chưa kiểm" min="0" max="2147483647" step="1"
          value={row.actual ?? ''} onChange={e => change(row.productId, e.target.value === '' ? null : e.target.valueAsNumber)} /></td>
        <td className="numeric stocktake-delta" data-label="SL lệch" data-delta={deltaTone(row)}>{row.actual === null ? '—' : number(row.actual - row.onHand)}</td>
        {showValue && <td className="numeric" data-label="Giá trị lệch">{value === null ? '—' : formatStocktakeVnd(value)}</td>}
      </tr>;
    })}</tbody></table>
    {!lines.length && <p className="work-state">Không có dòng nào trong mục này.</p>}
  </div><p className="receipt-entry-count">{total}/100 SKU</p></>;
}

function LineTable({ lines, canViewProduct = false, frame,showCost=false }: { lines: DraftLine[];
  canViewProduct?: boolean; showCost?:boolean;frame?: 'work-inset' }) {
  if (!lines.length) return <p>Chưa thêm SKU vào phiếu.</p>;
  return <div className={frame ?? 'table-scroll'} role="region" aria-label="Các dòng kiểm kho có thể cuộn" tabIndex={0}>
    <table className={(frame ? 'work-table' : 'data-table') + ' stocktake-lines'} data-cards={frame ? '' : undefined}><thead><tr>
      <th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
      <th scope="col" className="numeric">Tồn kho</th><th scope="col" className="numeric">Thực tế</th><th scope="col" className="numeric">SL lệch</th>
    </tr></thead><tbody>{lines.map(row => <tr key={row.productId}>
      <th scope="row" className="stocktake-sku">{canViewProduct && row.currentSku ? <Link className="text-link" to={'/products?q=' + encodeURIComponent(row.currentSku) + '&inspect=' + row.productId}>{row.sku}</Link> : row.sku}</th>
      <td className="receipt-entry-name work-wide work-line-name">{row.name}{!row.active && <small> · Ngừng kinh doanh</small>}{row.basisChanged?<small> · Tồn hoặc đơn vị đã thay đổi, cần đối chiếu lại</small>:showCost&&row.unitCost==null&&<small> · Chưa có giá vốn</small>}</td>
      <td className="receipt-entry-unit" {...(frame ? { 'data-label': 'ĐVT' } : {})}>{row.unit}</td><td className="numeric" data-label="Tồn kho">{number(row.onHand)}</td>
      <td className="numeric" data-label="Thực tế">{row.actual === null ? 'Chưa kiểm' : number(row.actual)}</td>
      <td className="numeric stocktake-delta" data-label="SL lệch" data-delta={deltaTone(row)}>
        {row.actual === null ? '—' : number(row.actual - row.onHand)}</td>
    </tr>)}</tbody></table>
  </div>;
}

function Retry({ message, retry }: { message: string; retry: () => void }) {
  return <div><p className="status-error" role="alert">{message}</p>
    <button type="button" className="button secondary" onClick={retry}>Thử lại</button></div>;
}
