import { formatVndDecimal } from '../../shared/vnd-format.js';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { ReceiptRetry } from '../receiving/ReceiptDirectory.js';
import { receiptPath } from '../receiving/receipt-workspace.js';
import { PurchaseReturnImport } from './PurchaseReturnImport.js';
import { returnDetailKey, returnQueries, trimReturnSearch } from './PurchaseReturnDirectory.js';
import { formatReturnDate, isUncertainReturn, purchaseReturnPath, purchaseReturns, returnUuid, sourceBalance,
  type ReturnAccess, type ReturnDetail, type ReturnDraft, type SourceDetail, type SourceLine } from './purchase-return.js';
import '../receiving/receipt-workspace.css';
import './purchase-return.css';

type DraftLine = { receiptLineId: string; quantity: string; note: string };
type DraftState = { note: string; lines: DraftLine[] };
type CreateInput = ReturnDraft & { requestId: string; receiptId: string };

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('vi').replace(/đ/gu, 'd');
const sourceLink = (id: string) => receiptPath + '?' + new URLSearchParams({ receipt: id });
const returnLink = (id: string) => purchaseReturnPath + '?' + new URLSearchParams({ return: id });
const sourceKey = (account: string, id: string) => ['purchase-return-source', account, id] as const;

function ChoosePurchaseSource({ access, onChoose }: { access: ReturnAccess; onChoose: (id: string) => void }) {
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
  return <section className="card receipt-filters" aria-label="Chọn phiếu nhập gốc">
    <h2>Chọn phiếu nhập gốc</h2>
    <p className="receipt-caption">Chỉ hiện phiếu đã hoàn thành có dòng đủ dữ liệu để trả. Mỗi phiếu trả gắn với một phiếu nhập.</p>
    <label className="field">Tìm mã phiếu nhập hoặc nhà cung cấp<input type="search" maxLength={100} value={input}
      onChange={event => setInput(event.target.value)} /></label>
    {current !== q || sources.isPending ? <p role="status">Đang tải phiếu nguồn…</p>
      : sources.error ? <ReceiptRetry error={sources.error} onRetry={() => void sources.refetch()} />
      : sources.data.items.length === 0 ? <p>Không tìm thấy phiếu nhập gốc đủ điều kiện.</p>
      : <div className="purchase-return-source-list">{sources.data.items.map(receipt =>
        <button key={receipt.id} className="button secondary" type="button" onClick={() => onChoose(receipt.id)}>
          {receipt.code} · {receipt.supplier} · {formatReturnDate(receipt.completedAt)}
        </button>)}</div>}
    <footer className="receipt-pagination"><span>Trang {page}</span><div className="receipt-actions">
      <button className="button secondary" type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trang trước</button>
      <button className="button secondary" type="button" disabled={page * 20 >= (sources.data?.total ?? 0) || page >= 10000}
        onClick={() => setPage(value => value + 1)}>Trang sau</button>
    </div></footer>
  </section>;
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
  return <div className="receipt-workspace purchase-return">
    <header className="receipt-page-heading">
      <div><Link className="text-link" to={purchaseReturnPath}>Trả hàng nhập</Link>
        <h1>{copying ? 'Sao chép phiếu trả' : id && original ? 'Sửa phiếu ' + original.code : 'Lập phiếu trả hàng nhập'}</h1></div>
      <span className="receipt-status" data-status="DRAFT">{id ? 'Phiếu tạm' : 'Chưa cấp mã phiếu'}</span>
    </header>
    {!sourceId ? <ChoosePurchaseSource access={access} onChoose={next => setParams({ receipt: next }, { replace: true })} />
      : source.error ? <div className="card"><ReceiptRetry error={source.error} onRetry={() => void source.refetch()} />
        {!recordId && <button className="button secondary" type="button" onClick={() => setParams({}, { replace: true })}>Chọn phiếu nhập khác</button>}
      </div>
      : source.data ? <ReturnForm key={sourceId + ':' + recordId} access={access} source={source.data} original={original} copying={copying} />
      : <p role="status">Đang tải dòng hàng của phiếu nhập gốc…</p>}
  </div>;
}

function ReturnForm({ access, source, original, copying }: {
  access: ReturnAccess; source: SourceDetail; original?: ReturnDetail | undefined; copying: boolean;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [baseline] = useState<DraftState>(() => ({ note: original?.note ?? '',
    lines: original?.lines.map(line => ({ receiptLineId: line.receiptLineId, quantity: String(line.quantity), note: line.note })) ?? [] }));
  const [draft, setDraft] = useState(baseline);
  const [find, setFind] = useState('');
  const [localError, setLocalError] = useState('');
  const [retry, setRetry] = useState<CreateInput>();
  const searchInput = useRef<HTMLInputElement>(null);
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
        event.preventDefault(); searchInput.current.focus(); searchInput.current.select();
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
  const disabled = save.isPending || !!retry;
  const byId = new Map(source.lines.map(line => [line.id, line]));
  const search = fold(trimReturnSearch(find));
  const options = source.lines.filter(line => !search || [line.sku, line.name, line.barcode ?? ''].some(value => fold(value).includes(search)));
  function add(sourceLine: SourceLine) {
    const selected = draft.lines.find(line => line.receiptLineId === sourceLine.id);
    const next = (Number(selected?.quantity) || 0) + 1;
    if (next > sourceBalance(sourceLine)) { setLocalError('Số lượng vượt lượng còn trả của ' + sourceLine.sku + '.'); return; }
    if (draft.lines.length >= 100 && !selected) { setLocalError('Mỗi phiếu có tối đa 100 dòng.'); return; }
    setLocalError('');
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
  return <>
    <section className="card" aria-label="Phiếu nguồn">
      <div className="purchase-return-source-meta">
        <Link className="text-link" to={sourceLink(source.id)}>{source.code}</Link>
        <strong>{source.supplier}</strong><span>Nhập kho {formatReturnDate(source.completedAt)}</span>
      </div>
      {copying && <p className="receipt-caption">Bản sao chỉ giữ các dòng và ghi chú. Lượng còn trả được kiểm tra lại.</p>}
    </section>
    <section className="card receipt-picker" aria-label="Thêm dòng trả">
      <label className="field">Tìm hàng trong phiếu gốc<input type="search" aria-label="Tìm hàng trong phiếu gốc"
        placeholder="SKU, tên hoặc mã vạch (F3)" maxLength={100} ref={searchInput} value={find}
        disabled={disabled} onChange={event => setFind(event.target.value)} /></label>
      {!disabled && <div className="receipt-actions">
        <PurchaseReturnImport source={source} occupied={draft.lines.length > 0} onApply={lines => {
          if (draft.lines.length || !lines.length) return;
          setDraft(current => ({ ...current, lines: lines.map(line => ({ ...line, quantity: String(line.quantity) })) }));
          setLocalError('');
        }} />
        {draft.lines.length > 0 && <span className="receipt-caption">Nhập Excel chỉ dành cho bản nháp chưa có dòng hàng.</span>}
      </div>}
      {!options.length && <p>Không tìm thấy dòng phù hợp trong phiếu nhập.</p>}
      <div className="receipt-picker-results">
        {options.map(line => {
          const count = sourceBalance(line);
          return <button className="button secondary" type="button" key={line.id} onClick={() => add(line)}
            disabled={disabled || count <= 0}>
            {line.sku} · {line.name} · {line.unitName || 'ĐVT gốc'} · Còn trả {count}
          </button>;
        })}
      </div>
    </section>
    <form className="receipt-form-grid" noValidate onSubmit={submit}>
      <fieldset className="card receipt-line-edit" disabled={disabled}>
        <legend>Dòng hàng trả</legend>
        {!draft.lines.length && <p>Chưa có dòng. Chọn hàng từ phiếu nhập gốc.</p>}
        {draft.lines.map((line, index) => {
          const from = byId.get(line.receiptLineId);
          const historical = original?.lines.find(item => item.receiptLineId === line.receiptLineId);
          const sku = from?.sku ?? historical?.sku ?? 'Dòng ' + (index + 1);
          const name = from?.name ?? historical?.name ?? 'Không còn thấy dòng nguồn';
          return <section className="receipt-edit-line" key={line.receiptLineId}>
            <div className="receipt-line-title"><strong>{index + 1}. {sku} · {name}</strong>
              <span>{from?.unitName ?? historical?.unitName ?? '—'}</span></div>
            <label className="field">Số lượng trả {sku}<input type="number" min={1} step={1} value={line.quantity}
              aria-label={'Số lượng trả ' + sku + (draft.lines.filter(item => byId.get(item.receiptLineId)?.sku === sku).length > 1 ? ' dòng ' + (index + 1) : '')}
              onChange={event => edit(line, { quantity: event.target.value })} /></label>
            <label className="field">Ghi chú dòng {index + 1}<input maxLength={500} value={line.note}
              onChange={event => edit(line, { note: event.target.value })} /></label>
            <div className="receipt-line-total"><span>Còn trả: {from ? sourceBalance(from) : '—'}</span>
              {access.admin && <span>Đơn giá gốc ròng: {formatVndDecimal(from?.unitPriceMinor)}</span>}</div>
            <button type="button" className="button secondary" onClick={() => setDraft(current => ({
              ...current, lines: current.lines.filter(item => item.receiptLineId !== line.receiptLineId),
            }))}>Bỏ dòng {index + 1}</button>
          </section>;
        })}
      </fieldset>
      <div className="card receipt-header-edit">
        <fieldset className="form-fields" disabled={disabled}>
          <legend>Thông tin phiếu trả</legend>
          <label className="field">Ghi chú phiếu<textarea rows={3} maxLength={500} value={draft.note}
            onChange={event => setDraft(current => ({ ...current, note: event.target.value }))} /></label>
        </fieldset>
        <p className="receipt-caption">Lưu tạm không giữ chỗ hàng và không ghi công nợ. Ngày trả là lúc hoàn thành.</p>
        {stockWarning.length > 0 && <p role="status">Tồn hiện tại không đủ cho {stockWarning.join(', ')}. Có thể lưu tạm nhưng chưa thể hoàn thành.</p>}
        {localError && <p role="alert" className="status-error">{localError}</p>}
        {save.error && <p role="alert" className="status-error">{retry ? 'Chưa rõ đã lưu hay chưa. Kiểm tra lại cùng yêu cầu để không tạo trùng.' : save.error.message}</p>}
        <div className="receipt-actions">
          <Link className="button secondary" to={original && !copying ? returnLink(original.id) : purchaseReturnPath}>Quay lại</Link>
          <button className="button" type="submit" disabled={save.isPending || !draft.lines.length}>
            {save.isPending ? 'Đang lưu…' : retry ? 'Kiểm tra lại' : 'Lưu tạm'}
          </button>
        </div>
      </div>
    </form>
  </>;
}
