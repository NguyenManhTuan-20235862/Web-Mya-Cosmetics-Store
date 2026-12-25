import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListPagination } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { ReceiptRetry } from '../receiving/ReceiptDirectory.js';
import { receiptPath } from '../receiving/receipt-workspace.js';
import { productPhotoUrl } from '../products/ProductPhotos.js';
import { PurchaseReturnImport } from './PurchaseReturnImport.js';
import { returnDetailKey, returnQueries, trimReturnSearch } from './PurchaseReturnDirectory.js';
import { formatReturnDate, isUncertainReturn, purchaseReturnPath, purchaseReturns, returnUuid, sourceBalance,
  type ReturnAccess, type ReturnDetail, type ReturnDraft, type SourceDetail, type SourceLine } from './purchase-return.js';
import '../receiving/receipt-workspace.css';
import '../receiving/receipt-entry.css';
import './purchase-return.css';

type DraftLine = { receiptLineId: string; quantity: string; note: string };
type DraftState = { note: string; lines: DraftLine[] };
type LineSort = 'original' | 'sku-asc' | 'sku-desc' | 'name-asc' | 'name-desc' | 'qty-asc' | 'qty-desc';
const lineSortOptions: { value: LineSort; label: string }[] = [
  { value: 'original', label: 'Thứ tự nhập' },
  { value: 'sku-asc', label: 'Mã hàng A–Z' }, { value: 'sku-desc', label: 'Mã hàng Z–A' },
  { value: 'name-asc', label: 'Tên hàng A–Z' }, { value: 'name-desc', label: 'Tên hàng Z–A' },
  { value: 'qty-asc', label: 'Số lượng tăng dần' }, { value: 'qty-desc', label: 'Số lượng giảm dần' },
];
const lineCollator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
function SourcePhoto({ id }: { id: string | null | undefined }) {
  return id ? <img className="purchase-return-photo" loading="lazy" alt="" src={productPhotoUrl(id)} /> : <span aria-label="Không có ảnh">—</span>;
}
type CreateInput = ReturnDraft & { requestId: string; receiptId: string };

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('vi').replace(/đ/gu, 'd');
const sourceLink = (id: string) => receiptPath + '?' + new URLSearchParams({ receipt: id });
const returnLink = (id: string) => purchaseReturnPath + '?' + new URLSearchParams({ return: id });
const sourceKey = (account: string, id: string) => ['purchase-return-source', account, id] as const;

type Heading = { title: string; status: string; back: string };

function EditorBar({ title, status, back, children }: Heading & { children?: ReactNode }) {
  return <header className="work-bar">
    <Link to={back} className="button secondary list-toolbar-icon-button" aria-label="Quay lại" title="Quay lại trả hàng nhập"><ListToolbarIcon name="back" /></Link>
    <h1>{title}</h1>
    <span className="receipt-status" data-status="DRAFT">{status}</span>
    {children}
  </header>;
}

function ChoosePurchaseSource({ access, heading, onChoose }: { access: ReturnAccess; heading: Heading; onChoose: (id: string) => void }) {
  const [input, setInput] = useState('');
  const [q, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const current = trimReturnSearch(input);
  useEffect(() => {
    const timer = window.setTimeout(() => { setQuery(current); setPage(1); }, 240);
    return () => window.clearTimeout(timer);
  }, [current]);
  const sources = useQuery({
    queryKey: ['purchase-return-sources', access.accountId, q, page],
    queryFn: ({ signal }) => purchaseReturns.sources(q, page, signal),
  });
  const total = sources.data?.total ?? 0;
  const pages = Math.min(10000, Math.max(1, Math.ceil(total / 20)));
  return <div className="work-page">
    <EditorBar {...heading}>
      <div className="list-search"><label className="field list-search-field"><span className="sr-only">Tìm mã phiếu nhập hoặc nhà cung cấp</span>
        <ListToolbarIcon name="search" />
        <input type="search" maxLength={100} placeholder="Tìm mã phiếu nhập hoặc nhà cung cấp" value={input} onChange={event => setInput(event.target.value)} />
      </label></div>
    </EditorBar>
    <div className="work-body"><section className="work-frame" aria-label="Chọn phiếu nhập gốc">
      <div className="work-notice"><p><strong>Chọn phiếu nhập gốc.</strong> Chỉ hiện phiếu đã hoàn thành có dòng đủ dữ liệu để trả. Mỗi phiếu trả gắn với một phiếu nhập.</p></div>
      {current !== q || sources.isPending ? <p className="work-state" role="status">Đang tải phiếu nguồn…</p>
        : sources.error ? <WorkRetry onRetry={() => void sources.refetch()}>{sources.error.message}</WorkRetry> : <>
          <div className="work-scroll" role="region" aria-label="Phiếu nhập có thể trả" tabIndex={0}>
            {sources.data.items.length === 0 ? <p className="work-state">Không tìm thấy phiếu nhập gốc đủ điều kiện.</p>
              : <table className="work-table" data-cards><thead><tr><th scope="col">Mã phiếu nhập</th><th scope="col">Nhà cung cấp</th><th scope="col">Ngày nhập kho</th></tr></thead>
                <tbody>{sources.data.items.map(receipt => <tr key={receipt.id}>
                  <th scope="row" className="work-code"><button className="work-row-button" type="button" onClick={() => onChoose(receipt.id)}>{receipt.code}</button></th>
                  <td className="work-wide" data-label="Nhà cung cấp">{receipt.supplier}</td><td className="work-code" data-label="Ngày nhập kho">{formatReturnDate(receipt.completedAt)}</td>
                </tr>)}</tbody></table>}
          </div>
          <ListPagination label="Phân trang phiếu nhập gốc" itemLabel="phiếu" page={Math.min(page, pages)} pageCount={pages}
            pageSize={20} pageSizes={[20]} total={total} onPage={setPage} onPageSize={() => undefined} />
        </>}
    </section></div>
  </div>;
}

export function PurchaseReturnEditor(access: ReturnAccess) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const copyId = params.get('copy');
  const requestedSource = params.get('receipt');
  const recordId = id ?? (returnUuid(copyId) ? copyId : '');
  const copying = !id && !!recordId;
  const saved = useQuery({
    queryKey: returnDetailKey(access.accountId, recordId), enabled: returnUuid(recordId),
    queryFn: ({ signal }) => purchaseReturns.detail(recordId, signal),
  });
  const sourceId = recordId ? saved.data?.receiptId : requestedSource;
  const source = useQuery({
    queryKey: sourceKey(access.accountId, sourceId ?? ''), enabled: returnUuid(sourceId),
    queryFn: ({ signal }) => purchaseReturns.source(sourceId!, signal), staleTime: 0,
  });
  const original = saved.data;
  if (!access.canCreate || id && !returnUuid(id)) return <section className="card"><h1>Không thể lập phiếu trả</h1>
    <Link to={purchaseReturnPath}>Quay về danh sách</Link></section>;
  if (recordId && saved.error) return <ReceiptRetry error={saved.error} onRetry={() => void saved.refetch()} />;
  if (recordId && (!original || saved.isFetching && !saved.isFetchedAfterMount)) return <p role="status">Đang tải phiếu trả…</p>;
  if (id && original && !original.canEdit || copying && original?.status === 'CANCELLED') {
    return <section className="card"><h1>Phiếu này không thể sửa hoặc sao chép</h1>
      <Link to={returnLink(recordId)}>Mở chi tiết phiếu trả</Link></section>;
  }
  const heading: Heading = {
    title: copying ? 'Sao chép phiếu trả' : id && original ? 'Sửa phiếu ' + original.code : 'Lập phiếu trả hàng nhập',
    status: id ? 'Phiếu tạm' : 'Chưa cấp mã phiếu',
    back: original && !copying ? returnLink(original.id) : purchaseReturnPath,
  };
  if (!sourceId) return <ChoosePurchaseSource access={access} heading={heading} onChoose={next => setParams({ receipt: next }, { replace: true })} />;
  if (source.data && !source.error) return <ReturnForm key={sourceId + ':' + recordId} access={access} heading={heading}
    source={source.data} original={original} copying={copying} />;
  return <div className="work-page">
    <EditorBar {...heading} />
    <div className="work-body"><section className="work-frame" aria-label="Phiếu nhập gốc">
      {source.error ? <><WorkRetry onRetry={() => void source.refetch()}>{source.error.message}</WorkRetry>
        {!recordId && <p className="work-state"><button className="button secondary" type="button" onClick={() => setParams({}, { replace: true })}>Chọn phiếu nhập khác</button></p>}</>
        : <p className="work-state" role="status">Đang tải dòng hàng của phiếu nhập gốc…</p>}
    </section></div>
  </div>;
}

function ReturnForm({ access, heading, source, original, copying }: {
  access: ReturnAccess; heading: Heading; source: SourceDetail; original?: ReturnDetail | undefined; copying: boolean;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [baseline] = useState<DraftState>(() => ({ note: original?.note ?? '',
    lines: original?.lines.map(line => ({ receiptLineId: line.receiptLineId, quantity: String(line.quantity), note: line.note })) ?? [] }));
  const [draft, setDraft] = useState(baseline);
  const [showImages, setShowImages] = useState(false);
  const [lineSort, setLineSort] = useState<LineSort>('original');
  const [find, setFind] = useState('');
  const [finding, setFinding] = useState(false);
  const [localError, setLocalError] = useState('');
  const [retry, setRetry] = useState<CreateInput>();
  const searchInput = useRef<HTMLInputElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const existing = useRef(!copying ? original : undefined);
  const locked = JSON.stringify(draft) !== JSON.stringify(baseline) || copying;
  const once = useSubmitOnce();
  const save = useMutation({
    mutationFn: async (input: CreateInput) => {
      const record = existing.current;
      try {
        return record ? await purchaseReturns.save(record.id, { expectedVersion: record.version, lines: input.lines, note: input.note ?? '' })
          : await purchaseReturns.create(input);
      } catch (error) {
        setRetry(!record && isUncertainReturn(error) ? input : undefined);
        throw error;
      }
    },
    onSuccess: result => {
      finished.current = true;
      void client.invalidateQueries({ queryKey: returnQueries(access.accountId) });
      void client.invalidateQueries({ queryKey: returnDetailKey(access.accountId, result.id) });
      navigate(returnLink(result.id), { replace: true });
    },
  });

  useEffect(() => {
    const hotkey = (event: KeyboardEvent) => {
      if (event.key === 'F3' && searchInput.current && !document.querySelector('[role="dialog"][data-state="open"]')) {
        event.preventDefault(); searchInput.current.focus(); searchInput.current.select(); setFinding(true);
      }
    };
    window.addEventListener('keydown', hotkey);
    return () => window.removeEventListener('keydown', hotkey);
  }, []);
  useEffect(() => {
    function leave(event: BeforeUnloadEvent) {
      if (finished.current || !(locked || save.isPending || retry)) return;
      event.preventDefault(); event.returnValue = '';
    }
    function anchor(event: MouseEvent) {
      if (finished.current || !(locked || save.isPending || retry) || event.defaultPrevented ||
          event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.target === '_blank' || !link.href.startsWith(window.location.origin + '/')) return;
      if (save.isPending || !window.confirm('Bạn có thay đổi chưa lưu. Bỏ nội dung phiếu trả?')) {
        event.preventDefault(); event.stopPropagation();
      }
    }
    window.addEventListener('beforeunload', leave);
    document.addEventListener('click', anchor, true);
    return () => { window.removeEventListener('beforeunload', leave); document.removeEventListener('click', anchor, true); };
  }, [locked, save.isPending, retry]);
  useEffect(() => {
    if (!finding) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !searchBox.current?.contains(event.target)) setFinding(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [finding]);
  const disabled = save.isPending || !!retry;
  const byId = new Map(source.lines.map(line => [line.id, line]));
  const showPrices = access.admin || source.lines.some(line => line.originalUnitPriceMinor != null || line.unitPriceMinor != null);
  const quoteLines = draft.lines.map(line => ({ receiptLineId: line.receiptLineId, quantity: Number(line.quantity) }));
  const canQuote = showPrices && !disabled && quoteLines.length > 0 && quoteLines.every(line => {
    const original = byId.get(line.receiptLineId);
    return !!original && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 1_000_000 &&
      line.quantity <= sourceBalance(original);
  });
  const quote = useQuery({
    queryKey: ['purchase-return-quote', access.accountId, source.id, quoteLines],
    enabled: canQuote, gcTime: 0, staleTime: 0, retry: false,
    queryFn: ({ signal }) => purchaseReturns.quote(source.id, quoteLines, signal),
  });
  // Never show the previous request's total while a changed or revalidated quantity is pending.
  const quoted = canQuote && !quote.isFetching && !quote.isError ? quote.data : undefined;
  const amounts = new Map(quoted?.lines.map(line => [line.receiptLineId, line.netMinor]) ?? []);
  const visibleLines = draft.lines.map((line, index) => ({ line, index }));
  if (lineSort !== 'original') {
    visibleLines.sort((a, b) => {
      const from = byId.get(a.line.receiptLineId), to = byId.get(b.line.receiptLineId);
      const comparison = lineSort.startsWith('qty') ? (Number(a.line.quantity) || 0) - (Number(b.line.quantity) || 0)
        : lineCollator.compare(lineSort.startsWith('sku') ? from?.sku ?? '' : from?.name ?? '',
          lineSort.startsWith('sku') ? to?.sku ?? '' : to?.name ?? '');
      return (lineSort.endsWith('desc') ? -comparison : comparison) || a.index - b.index;
    });
  }
  const search = fold(trimReturnSearch(find));
  const options = source.lines.filter(line => !search || [line.sku, line.name, line.barcode ?? ''].some(value => fold(value).includes(search)));
  function add(sourceLine: SourceLine) {
    const selected = draft.lines.find(line => line.receiptLineId === sourceLine.id);
    const next = (Number(selected?.quantity) || 0) + 1;
    if (next > sourceBalance(sourceLine)) { setLocalError('Số lượng vượt lượng còn trả của ' + sourceLine.sku + '.'); return; }
    if (draft.lines.length >= 100 && !selected) { setLocalError('Mỗi phiếu có tối đa 100 dòng.'); return; }
    setLocalError(''); setFinding(false); setFind('');
    setDraft(current => selected ? { ...current, lines: current.lines.map(line => line === selected ? { ...line, quantity: String(next) } : line) }
      : { ...current, lines: [...current.lines, { receiptLineId: sourceLine.id, quantity: '1', note: '' }] });
  }
  function edit(line: DraftLine, patch: Partial<DraftLine>) {
    setLocalError('');
    setDraft(current => ({ ...current, lines: current.lines.map(row => row.receiptLineId === line.receiptLineId ? { ...row, ...patch } : row) }));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    if (retry) { once(() => save.mutateAsync(retry)); return; }
    if (!draft.lines.length) { setLocalError('Chọn ít nhất một dòng của phiếu nhập gốc.'); return; }
    for (const line of draft.lines) {
      const from = byId.get(line.receiptLineId);
      if (!from) { setLocalError('Có dòng không còn đủ dữ liệu từ phiếu nhập gốc. Bỏ dòng đó rồi lưu lại.'); return; }
      const qty = Number(line.quantity);
      if (!Number.isInteger(qty) || qty <= 0 || qty > 1_000_000) {
        setLocalError('Nhập số lượng nguyên dương hợp lệ cho ' + from.sku + '.'); return;
      }
      if (qty > sourceBalance(from)) { setLocalError('Số lượng vượt lượng còn trả của ' + from.sku + '.'); return; }
    }
    setLocalError('');
    once(() => save.mutateAsync({ requestId: crypto.randomUUID(), receiptId: source.id,
      note: draft.note.trim(), lines: draft.lines.map(line => ({
        receiptLineId: line.receiptLineId, quantity: Number(line.quantity), note: line.note.trim(),
      })) }));
  }
  const stockWarning = (() => {
    const total = new Map<string, { qty: number; onHand: number; sku: string }>();
    for (const line of draft.lines) {
      const from = byId.get(line.receiptLineId);
      if (!from?.productId || from.onHand == null) continue;
      const current = total.get(from.productId) ?? { qty: 0, onHand: from.onHand, sku: from.sku };
      total.set(from.productId, { ...current, qty: current.qty + (Number(line.quantity) || 0) * from.unitFactor });
    }
    return [...total.values()].filter(row => row.qty > row.onHand).map(row => row.sku);
  })();
  const picker = <div className="receipt-entry-results">
    {!options.length && <p>Không tìm thấy dòng phù hợp trong phiếu nhập.</p>}
    {options.map(line => {
      const count = sourceBalance(line);
      return <button type="button" key={line.id} onClick={() => add(line)} disabled={disabled || count <= 0}>
        {showImages && access.canViewProduct && <SourcePhoto id={line.primaryImageId} />}<strong>{line.sku} · {line.name}</strong>{line.active===false&&<small> · Ngừng kinh doanh</small>}<small>{line.unitName || 'ĐVT gốc'} · Còn trả {count}</small>
      </button>;
    })}
  </div>;
  return <div className="work-page receipt-entry">
    <EditorBar {...heading}>
      <div ref={searchBox} className="list-search" onKeyDown={event => {
        if (event.key === 'Escape' && (finding || find)) { event.preventDefault(); setFind(''); setFinding(false); }
      }}>
        <label className="field list-search-field"><span className="sr-only">Tìm hàng trong phiếu gốc</span>
          <ListToolbarIcon name="search" />
          <input type="search" aria-label="Tìm hàng trong phiếu gốc" placeholder="Tìm hàng trong phiếu gốc (F3)" maxLength={100} autoComplete="off"
            ref={searchInput} value={find} disabled={disabled} onClick={() => setFinding(true)}
            onChange={event => { setFind(event.target.value); setFinding(true); }} />
        </label>
        {finding && !disabled && draft.lines.length > 0 && <div className="list-toolbar-popover">{picker}</div>}
      </div>
      {!disabled && <div className="work-bar-actions">
        <PurchaseReturnImport source={source} occupied={draft.lines.length > 0} onApply={lines => {
          if (draft.lines.length || !lines.length) return;
          setDraft(current => ({ ...current, lines: lines.map(line => ({ ...line, quantity: String(line.quantity) })) }));
          setLocalError('');
        }} />
      </div>}
    </EditorBar>
    <form className="work-body" noValidate onSubmit={submit}>
      <fieldset className="work-frame receipt-entry-lines" disabled={disabled}>
        <legend className="sr-only">Dòng hàng trả</legend>
        {copying && <p className="work-notice">Bản sao chỉ giữ các dòng và ghi chú. Lượng còn trả được kiểm tra lại.</p>}
        {!draft.lines.length && <p className="work-notice"><span><strong>Chọn hàng cần trả</strong> trong phiếu nhập gốc, hoặc nhập dòng từ Excel.</span></p>}
        <div className="purchase-return-line-tools">
          {access.canViewProduct && <label><input type="checkbox" checked={showImages} onChange={event => setShowImages(event.target.checked)} /> Hiện ảnh</label>}
          <label>Sắp xếp dòng <select value={lineSort} onChange={event => setLineSort(event.target.value as LineSort)}>
            {lineSortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select></label>
        </div>
        <div className="work-scroll" role="region" aria-label="Dòng hàng trong phiếu trả" tabIndex={0}>
          {!draft.lines.length ? picker : <table className="work-table">
            <thead><tr>
              <th scope="col">STT</th>{showImages && access.canViewProduct && <th scope="col">Ảnh</th>}<th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">Đơn vị</th>
              {showPrices && <><th scope="col" className="numeric">Giá nhập trước giảm</th><th scope="col" className="numeric">Giá trả (đã giảm)</th></>}
              <th scope="col" className="numeric">Còn trả</th><th scope="col" className="numeric">Số lượng trả</th>
              {showPrices && <th scope="col" className="numeric">Thành tiền</th>}
              <th scope="col"><span className="sr-only">Thao tác</span></th>
            </tr></thead>
            <tbody>{visibleLines.map(({ line, index }) => {
              const from = byId.get(line.receiptLineId);
              const historical = original?.lines.find(item => item.receiptLineId === line.receiptLineId);
              const sku = from?.sku ?? historical?.sku ?? 'Dòng ' + (index + 1);
              return <tr key={line.receiptLineId}>
                <td className="receipt-entry-order">{index + 1}</td>
                {showImages && access.canViewProduct && <td data-label="Ảnh"><SourcePhoto id={from?.primaryImageId} /></td>}
                <td className="receipt-entry-sku"><span>{sku}</span></td>
                <td className="receipt-entry-name"><strong>{from?.name ?? historical?.name ?? 'Không còn thấy dòng nguồn'}</strong>{from?.active===false&&<small> · Ngừng kinh doanh</small>}
                  <input className="receipt-entry-note" aria-label={'Ghi chú dòng ' + (index + 1)} placeholder="Ghi chú dòng" maxLength={500} value={line.note}
                    onChange={event => edit(line, { note: event.target.value })} /></td>
                <td className="receipt-entry-unit">{from?.unitName ?? historical?.unitName ?? '—'}</td>
                {showPrices && <><td className="numeric" data-label="Giá nhập trước giảm">{formatVndDecimal(from?.originalUnitPriceMinor)}</td>
                  <td className="numeric" data-label="Giá trả (đã giảm)">{formatVndDecimal(from?.unitPriceMinor)}</td></>}
                <td className="numeric" data-label="Còn trả">{from ? sourceBalance(from) : '—'}</td>
                <td className="numeric" data-label="Số lượng trả"><input className="receipt-entry-quantity" type="number" min={1} step={1} value={line.quantity}
                  aria-label={'Số lượng trả ' + sku + (draft.lines.filter(item => byId.get(item.receiptLineId)?.sku === sku).length > 1 ? ' dòng ' + (index + 1) : '')}
                  onChange={event => edit(line, { quantity: event.target.value })} /></td>
                {showPrices && <td className="numeric receipt-entry-amount" data-label="Thành tiền">{formatVnd(amounts.get(line.receiptLineId))}</td>}
                <td className="receipt-entry-remove"><button type="button" aria-label={'Bỏ dòng ' + (index + 1)} title="Bỏ dòng" onClick={() => {
                  setDraft(current => ({ ...current, lines: current.lines.filter(item => item.receiptLineId !== line.receiptLineId) }));
                  searchInput.current?.focus();
                }}><ListToolbarIcon name="close" /></button></td>
              </tr>;
            })}</tbody>
          </table>}
        </div>
        {!!draft.lines.length && <p className="receipt-entry-count">{draft.lines.length} dòng hàng</p>}
      </fieldset>
      <section className="work-frame receipt-entry-side" aria-label="Thông tin phiếu trả">
        <div className="receipt-entry-fields">
          <section aria-label="Phiếu nguồn"><dl className="work-facts">
            <div><dt>Phiếu nhập gốc</dt><dd><Link className="text-link" to={sourceLink(source.id)}>{source.code}</Link></dd></div>
            <div><dt>Ngày nhập kho</dt><dd>{formatReturnDate(source.completedAt)}</dd></div>
            <div><dt>Nhà cung cấp</dt><dd>{source.supplier}</dd></div>
          </dl></section>
          <label className="field">Ghi chú phiếu<textarea rows={3} maxLength={500} value={draft.note} disabled={disabled}
            onChange={event => setDraft(current => ({ ...current, note: event.target.value }))} /></label>
        </div>
        <div className="receipt-entry-foot">
          {showPrices && <>
            <dl className="receipt-entry-money" data-total><div><dt>Tổng thành tiền dự kiến</dt><dd aria-label="Tổng thành tiền dự kiến">{formatVnd(quoted?.totalMinor)}</dd></div></dl>
            {canQuote && quote.isFetching && <p role="status">Đang tính thành tiền dự kiến…</p>}
            {canQuote && quote.error && <div><p role="status">{quote.error.message}</p>
              <button type="button" className="button secondary" onClick={() => void quote.refetch()}>Tính lại thành tiền</button></div>}
          </>}
          {stockWarning.length > 0 && <p role="status">Tồn hiện tại không đủ cho {stockWarning.join(', ')}. Có thể lưu tạm nhưng chưa thể hoàn thành.</p>}
          {localError && <p role="alert" className="status-error">{localError}</p>}
          {save.error && <p role="alert" className="status-error">{retry ? 'Chưa rõ đã lưu hay chưa. Kiểm tra lại cùng yêu cầu để không tạo trùng.' : save.error.message}</p>}
          <button className="button" type="submit" disabled={save.isPending || !draft.lines.length}>
            {save.isPending ? 'Đang lưu…' : retry ? 'Kiểm tra lại' : 'Lưu tạm'}
          </button>
          <p className="receipt-caption">Lưu tạm không giữ chỗ hàng và không ghi công nợ. Ngày trả là lúc hoàn thành.</p>
        </div>
      </section>
    </form>
  </div>;
}
