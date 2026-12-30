import { MoneyInput } from '../../app/MoneyInput.js';
import { ReceiptImport, sameReceiptImportUnit, type ReceiptImportChoice } from './ReceiptImport.js';
import type { ReceiptImportItem } from './receipt-xlsx.js';
import { formatVndDecimal } from '../../shared/vnd-format.js';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoreMenu } from '../../app/MoreMenu.js';
import { ProductThumb } from '../products/ProductPhotos.js';
import { ProductPriceDialog } from '../products/ProductPriceDialog.js';
import { priceSettingsPath } from '../products/PriceListSettings.js';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { productCatalog } from '../products/product-catalog.js';
import { ProductCreateDialog } from '../products/ProductCreateDialog.js';
import { SupplierEditor } from '../suppliers/SupplierEditor.js';
import { supplierKeys, supplierResult } from '../suppliers/supplier-directory.js';
import { ReceiptPostingDialog } from './ReceiptActions.js';
import { ReceiptRetry, type ReceiptAccess } from './ReceiptDirectory.js';
import { isReceiptId, isUncertain, receiptApi, receiptDateTime, ReceiptProblem, receiptMoney, receiptPath, type Discount,
  type DraftInput, type ReceiptDetail, type ReceiptSaved } from './receipt-workspace.js';
import './receipt-entry.css';
import { holdLink } from '../../app/confirm.js';

type Unit = { id: string | null; name: string; factor: number; referencePrice: string | null; onHand: number | null };
type Picker = { id: string; sku: string; name: string; active: boolean; units: Unit[] };
type Contact = { id: string; name: string; code: string | null };
type Line = {
  key: string; productId: string; sku: string; name: string; active: boolean; unitId: string | null; unitName: string | null; factor: number;
  quantity: string; price: string; discountType: Discount; discountValue: string; note: string;
};
type EditDraft = ReturnType<typeof initial>;
type Save = { body: DraftInput; requestId: string; complete: boolean };
const precision = 1_000_000n;
/** Giảm theo tiền thì có dấu chấm phân nhóm; giảm theo % là số thường. */
function DiscountInput({ label, type, value, onChange }: { label: string; type: Discount; value: string; onChange: (value: string) => void }) {
  return type === 'AMOUNT' ? <MoneyInput aria-label={label} maxDigits={12} decimals={6} value={value} onValueChange={onChange} />
    : <input aria-label={label} inputMode="decimal" maxLength={19} value={value} onChange={event => onChange(event.target.value)} />;
}
const legalAmount = /^\d{1,12}(?:[.,]\d{1,6})?$/u;
const amount = (value: string) => value.trim().replace(',', '.');
function exact(value: string) {
  const [whole = '0', decimal = ''] = amount(value).split('.');
  return BigInt(whole) * precision + BigInt(decimal.padEnd(6, '0'));
}
const round = (value: bigint, divisor: bigint) => (value + divisor / 2n) / divisor;
function discounted(gross: bigint, kind: Discount, input: string): bigint | undefined {
  if (input && !legalAmount.test(input.trim())) return undefined;
  const value = exact(input || '0');
  if (kind === 'PERCENT' && value > 100n * precision || kind === 'AMOUNT' && value > gross * precision) return undefined;
  const discount = kind === 'PERCENT' ? round(gross * value, 100n * precision) : round(value, precision);
  return discount <= gross ? gross - discount : undefined;
}
function lineNet(line: Line) {
  if (!legalAmount.test(line.price.trim()) || !/^[0-9]{1,7}$/u.test(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > 1_000_000) return undefined;
  const gross = round(exact(line.price.trim()) * BigInt(line.quantity), precision);
  return discounted(gross, line.discountType, line.discountValue.trim());
}
function initial(record?: ReceiptDetail, copy = false) {
  const linked: Contact | null = record?.supplierId ? {
    id: record.supplierId, name: record.supplier ?? 'Nhà cung cấp', code: record.supplierCode,
  } : null;
  return {
    supplier: linked,
    receiverId: !copy ? record?.receiverId ?? '' : '',
    note: !copy ? record?.note ?? '' : '',
    discountType: !copy ? record?.discountType ?? 'AMOUNT' as const : 'AMOUNT' as const,
    discountValue: !copy ? record?.discountValue ?? '0' : '0',
    lines: record?.lines.flatMap(line => line.productId ? [{
      key: line.id, productId: line.productId, sku: line.sku, name: line.name, active: line.productActive !== false, unitId: line.unitId, unitName: line.unitName,
      factor: line.unitFactor, quantity: String(line.quantity), price: !copy ? line.unitPriceMinor ?? '' : '',
      discountType: !copy ? line.discountType ?? 'AMOUNT' as const : 'AMOUNT' as const,
      discountValue: !copy ? line.discountValue ?? '0' : '0', note: !copy ? line.note ?? '' : '',
    }] : []) ?? [],
  };
}
function newLine(product: Picker, unit: Unit): Line {
  return { key: crypto.randomUUID(), productId: product.id, sku: product.sku, name: product.name, active: product.active, unitId: unit.id,
    unitName: unit.name, factor: unit.factor, quantity: '1', price: unit.referencePrice ?? '',
    discountType: 'AMOUNT', discountValue: '0', note: '' };
}
function navigateBack(fromList: string) { return receiptPath + (fromList ? '?' + fromList : ''); }

export function ReceiptWorkspaceEditor(access: ReceiptAccess) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const copyId = params.get('copy');
  const reading = id ?? (isReceiptId(copyId) ? copyId : '');
  const copy = !id && Boolean(reading);
  const listParams = new URLSearchParams(params.get('fromList') ?? '');
  listParams.delete('receipt');
  const fromList = listParams.toString();
  const source = useQuery({
    queryKey: ['receipt-directory-detail', access.accountId, reading],
    enabled: isReceiptId(reading),
    queryFn: ({ signal }) => receiptApi.read(reading, signal),
  });
  if (!access.canCreate || id && !isReceiptId(id)) return <main className="card"><h1>Không thể lập phiếu nhập</h1>
    <Link to={navigateBack(fromList)}>Quay lại danh sách</Link></main>;
  if (reading && source.isError) return <ReceiptRetry error={source.error} onRetry={() => void source.refetch()} />;
  if (reading && (source.isFetching && !source.isFetchedAfterMount || !source.data)) return <p role="status">Đang tải phiếu…</p>;
  if (id && source.data && !source.data.canEdit) return <section className="card"><h1>Không thể sửa phiếu này</h1>
    <p>Chỉ phiếu tạm thuộc luồng mới và đúng quyền mới được sửa.</p><Link className="text-link" to={navigateBack(fromList)}>Quay lại danh sách</Link></section>;
  if (copy && source.data?.status === 'CANCELLED') return <section className="card"><h1>Không sao chép phiếu đã hủy</h1>
    <Link className="text-link" to={navigateBack(fromList)}>Quay lại danh sách</Link></section>;
  return <Editor key={reading || 'new'} access={access} record={source.data} copy={copy} fromList={fromList} />;
}

function Editor({ access, record, copy, fromList }: { access: ReceiptAccess; record?: ReceiptDetail | undefined; copy: boolean; fromList: string }) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [baseline] = useState(() => initial(record, copy));
  const [draft, setDraft] = useState<EditDraft>(baseline);
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const [search, setSearch] = useState('');
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [pricing, setPricing] = useState<{ productId: string; unitId: string | null; name: string } | null>(null);
  const canPrice = access.admin && access.canEditPrice;
  const [findingSupplier, setFindingSupplier] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState('');
  const [supplierPage, setSupplierPage] = useState(1);
  const [uncertain, setUncertain] = useState<Save>();
  const [paid, setPaid] = useState('0');
  const [posting, setPosting] = useState<ReceiptSaved>();
  const searchInput = useRef<HTMLInputElement>(null);
  const supplierButton = useRef<HTMLButtonElement>(null);
  const supplierChosen = useRef<HTMLButtonElement>(null);
  const supplierBox = useRef<HTMLDivElement>(null);
  const [now] = useState(() => new Date());
  const [sideOpen, setSideOpen] = useState(true);
  const createProductButton = useRef<HTMLButtonElement>(null);
  const supplierSearch = useRef<HTMLInputElement>(null);
  const justSaved = useRef(false);
  const appliedSource = useRef(!copy ? record : undefined);
  const uiChanged = JSON.stringify(draft) !== JSON.stringify(baseline) || copy;
  const submitOnce = useSubmitOnce();
  const prefs = supplierKeys(access.accountId, access.admin);
  const lookup = useQuery({
    queryKey: ['receipt-workspace-products', access.accountId, search],
    enabled: !!search,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/receipt-workspace-products', {
      params: { query: { q: search } }, signal,
    }), 'Không tải được danh sách hàng.'),
  });
  const candidates = useQuery({
    queryKey: ['receipt-workspace-suppliers', access.accountId, supplierQuery, supplierPage],
    enabled: findingSupplier && access.canSelectSupplier,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/suppliers', {
      params: { query: { q: supplierQuery.trim(), page: supplierPage, pageSize: 20 } }, signal,
    }), 'Không tải được danh bạ nhà cung cấp.'),
  });
  const receivers = useQuery({
    queryKey: ['receipt-workspace-receivers', access.accountId], enabled: access.admin,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/receipt-workspace-receivers', { signal }), 'Không tải được người nhập.'),
  });
  const mutation = useMutation({
    mutationFn: async ({ body, requestId, complete }: Save) => {
      try {
        const current = appliedSource.current;
        return current ? await receiptApi.patch(current.id, body, current.version) : await receiptApi.create(body, requestId);
      } catch (problem) {
        if (!appliedSource.current && isUncertain(problem)) setUncertain({ body, requestId, complete });
        else setUncertain(undefined);
        throw problem;
      }
    },
    onSuccess: (saved: ReceiptSaved, { complete }) => {
      justSaved.current = true;
      if (complete) { setUncertain(undefined); setPosting(saved); } else leave(saved);
    },
  });
  function leave(saved: ReceiptSaved) {
    void cache.invalidateQueries({ queryKey: ['receipt-directory'] });
    void cache.invalidateQueries({ queryKey: ['receipt-directory-detail', access.accountId, saved.id] });
    const to = new URLSearchParams(fromList); to.set('receipt', saved.id);
    navigate(receiptPath + '?' + to, { replace: true });
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(find.trim().normalize('NFC')), 220);
    return () => window.clearTimeout(timer);
  }, [find]);
  useEffect(() => {
    const hotkey = (event: KeyboardEvent) => {
      if (event.key === 'F3' && !document.querySelector(':is([role="dialog"], [role="alertdialog"])[data-state="open"]')) {
        event.preventDefault(); searchInput.current?.focus(); searchInput.current?.select();
      }
    };
    window.addEventListener('keydown', hotkey);
    return () => window.removeEventListener('keydown', hotkey);
  }, []);
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (!justSaved.current && (uiChanged || mutation.isPending || uncertain)) { event.preventDefault(); event.returnValue = ''; }
    }
    function anchor(event: MouseEvent) {
      if (justSaved.current || !(uiChanged || mutation.isPending || uncertain) || event.defaultPrevented ||
          event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.target === '_blank' || !link.href.startsWith(window.location.origin + '/')) return;
      holdLink(event, link, mutation.isPending ? null : { title: 'Rời trang?', message: 'Phiếu đang có thay đổi chưa lưu. Rời trang sẽ bỏ nội dung này.', action: 'Rời trang', danger: true });
    }
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', anchor, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload); document.removeEventListener('click', anchor, true);
    };
  }, [uiChanged, mutation.isPending, uncertain]);

  useEffect(() => {
    if (!findingSupplier) return;
    const dismiss = (event: Event) => { if (event.target instanceof Node && !supplierBox.current?.contains(event.target)) setFindingSupplier(false); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('focusin', dismiss); };
  }, [findingSupplier]);

  function pick(item: Picker, unit: Unit) {
    const existing = draft.lines.find(line => line.productId === item.id && line.unitId === unit.id);
    if (Number(existing?.quantity) >= 1_000_000) { setError('Dòng hàng đã đạt số lượng tối đa.'); return; }
    setDraft(current => {
      const previous = current.lines.find(line => line.productId === item.id && line.unitId === unit.id);
      if (previous) return { ...current, lines: current.lines.map(line => line === previous
        ? { ...line, quantity: String(Math.min(1_000_000, (Number(line.quantity) || 0) + 1)) } : line) };
      return current.lines.length < 100 ? { ...current, lines: [...current.lines, newLine(item, unit)] } : current;
    });
    setFind(''); searchInput.current?.focus();
  }
  function importLines(items: ReceiptImportItem[], choices: Record<number, ReceiptImportChoice>) {
    const lines = [...draft.lines];
    for (const item of items) {
      const index = lines.findIndex(line => sameReceiptImportUnit(line, item));
      if (index >= 0 && choices[item.row] !== 'overwrite') continue;
      const imported: Line = {
        key: index >= 0 ? lines[index]!.key : crypto.randomUUID(),
        productId: item.productId, sku: item.sku, name: item.name, active: item.active, unitId: item.unitId,
        unitName: item.unitName, factor: item.factor, quantity: String(item.quantity),
        price: item.unitPriceMinor ?? '', discountType: item.discountType, discountValue: item.discountValue, note: item.note,
      };
      if (index >= 0) lines[index] = imported; else lines.push(imported);
    }
    if (lines.length > 100) return 'Phiếu chỉ hỗ trợ tối đa 100 dòng hàng. Không áp dụng tệp.';
    const totals = new Map<string, number>();
    const keys = new Set<string>();
    for (const line of lines) {
      const key = line.productId + ':' + (line.unitId ?? 'base');
      if (keys.has(key)) return 'Phiếu có dòng hàng trùng. Không áp dụng tệp.';
      keys.add(key);
      const qty = Number(line.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1_000_000) return 'Số lượng dòng hàng hiện tại không hợp lệ.';
      const total = (totals.get(line.productId) ?? 0) + qty * line.factor;
      if (total > 2147483647) return 'Tổng số lượng quy đổi vượt giới hạn. Không áp dụng tệp.';
      totals.set(line.productId, total);
    }
    setDraft(current => ({ ...current, lines }));
    setError('');
    return undefined;
  }
  function changeLine(key: string, patch: Partial<Line>) {
    setDraft(current => ({ ...current, lines: current.lines.map(line => line.key === key ? { ...line, ...patch } : line) }));
  }
  function submit(event: FormEvent) { event.preventDefault(); save(false); }
  function save(complete: boolean) {
    if (mutation.isPending || posting) return;
    if (uncertain) { submitOnce(() => mutation.mutateAsync(uncertain)); return; }
    if (!draft.lines.length) { setError('Thêm ít nhất một dòng hàng trước khi lưu.'); searchInput.current?.focus(); return; }
    for (const [index, line] of draft.lines.entries()) {
      if (!/^[0-9]{1,7}$/u.test(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > 1_000_000 ||
          (line.price.trim() && !legalAmount.test(line.price.trim())) ||
          (line.discountValue.trim() && !legalAmount.test(line.discountValue.trim())) ||
          (line.discountType === 'PERCENT' && amount(line.discountValue) && Number(amount(line.discountValue)) > 100) ||
          (line.price.trim() && lineNet(line) === undefined)) {
        setError('Kiểm tra số lượng, giá và giảm giá ở dòng ' + (index + 1) + '.'); return;
      }
    }
    if ((draft.discountValue.trim() && !legalAmount.test(draft.discountValue.trim())) ||
          (draft.discountType === 'PERCENT' && Number(amount(draft.discountValue)) > 100) ||
          (total !== undefined && finalTotal === undefined)) { setError('Giảm giá toàn phiếu không hợp lệ.'); return; }
    if (complete) {
      if (!draft.supplier) { setError('Chọn nhà cung cấp trước khi hoàn thành.'); setSideOpen(true); requestAnimationFrame(() => supplierSearch.current?.focus()); return; }
      if (finalTotal === undefined) { setError('Nhập đủ đơn giá các dòng hàng trước khi hoàn thành.'); return; }
      if (!validPaid) { setError('Tiền trả NCC phải là số nguyên, không vượt số cần trả.'); return; }
    }
    setError('');
    const input: DraftInput = {
      supplierId: draft.supplier?.id ?? null, ...(access.admin ? { receiverId: draft.receiverId || null } : {}),
      note: draft.note.trim(), discountType: draft.discountType, discountValue: amount(draft.discountValue) || '0',
      lines: draft.lines.map(line => ({
        productId: line.productId, unitId: line.unitId, quantity: Number(line.quantity),
        unitPriceMinor: amount(line.price) || null, discountType: line.discountType, discountValue: amount(line.discountValue) || '0', note: line.note.trim(),
      })),
    };
    submitOnce(() => mutation.mutateAsync({ body: input, requestId: crypto.randomUUID(), complete }));
  }
  const amounts = draft.lines.map(lineNet);
  const total = amounts.length && amounts.every(value => value !== undefined)
    ? amounts.reduce<bigint>((sum, value) => sum + value!, 0n) : undefined;
  const finalTotal = total !== undefined ? discounted(total, draft.discountType, draft.discountValue.trim()) : undefined;
  const paidVnd = paid.trim() || '0';
  const validPaid = /^\d{1,18}$/u.test(paidVnd) && finalTotal !== undefined && BigInt(paidVnd) <= finalTotal;
  const disabled = mutation.isPending || !!uncertain || !!posting;
  const quantityTotal = draft.lines.reduce((sum, line) => sum + (/^[0-9]{1,7}$/u.test(line.quantity) ? Number(line.quantity) : 0), 0);
  const pendingLookup = find.trim().normalize('NFC') !== search;
  return <div className="work-page receipt-entry entry-page" data-side-closed={!sideOpen || undefined}>
    <header className="work-bar">
      <Link to={navigateBack(fromList)} className="button secondary list-toolbar-icon-button" aria-label="Quay lại" title="Quay lại danh sách nhập hàng"><ListToolbarIcon name="back" /></Link>
      <h1>Nhập hàng</h1>
      <div className="list-search" onKeyDown={event => { if (event.key === 'Escape' && find) { event.preventDefault(); setFind(''); searchInput.current?.focus(); } }}>
        <label className="field list-search-field"><span className="sr-only">Tìm SKU, tên hoặc mã vạch</span>
          <ListToolbarIcon name="search" />
          <input ref={searchInput} aria-label="Tìm SKU, tên hoặc mã vạch" type="search" maxLength={100} autoComplete="off"
            placeholder="Tìm hàng hóa theo mã hoặc tên (F3)" disabled={disabled}
            value={find} onChange={event => setFind(event.target.value)} />
        </label>
        {access.canCreateProduct && !disabled && <div className="receipt-entry-tools"><ProductCreateDialog catalog={productCatalog} singleOnly
          launcher={{ button: <button ref={createProductButton} type="button" className="receipt-entry-tool" aria-label="Tạo hàng hóa" title="Tạo hàng hóa"><ListToolbarIcon name="plus" /></button>,
            restoreFocus: () => createProductButton.current?.focus() }}
          canManageUnits={access.admin} canSeeSuppliers={access.canSelectSupplier} canSeeSalePrice={access.canEditPrice} canEditPrice={access.canEditPrice}
          onCreated={() => void cache.invalidateQueries({ queryKey: ['receipt-workspace-products'] })}
          onSingleCreated={product => pick({ ...product, active: true, units: [] }, {
            id: product.baseUnit?.id ?? null, name: product.baseUnit?.name ?? 'Đơn vị cơ bản', factor: 1, referencePrice: null, onHand: null,
          })} /></div>}
        {!!find.trim() && <div className="list-toolbar-popover receipt-entry-results">{pendingLookup || lookup.isPending
          ? <p role="status">Đang tìm hàng…</p> : lookup.isError ? <ReceiptRetry error={lookup.error} onRetry={() => void lookup.refetch()} />
            : <>
              {lookup.data?.length === 0 && <p>Không tìm thấy hàng phù hợp.</p>}
              {!!lookup.data?.length && <ul aria-label="Kết quả tìm hàng">{lookup.data.flatMap(item => item.units.map(unit => {
                const added = draft.lines.some(line => line.productId === item.id && line.unitId === unit.id);
                return <li key={item.id + ':' + unit.id}><button type="button" className="receipt-entry-result" onClick={() => pick(item, unit)} disabled={disabled || draft.lines.length >= 100 && !added}>
                  {access.canViewProducts && <ProductThumb productId={item.id} />}
                  <span><strong>{item.name} ({unit.name})</strong>
                    <span className="receipt-entry-result-facts"><span>{item.sku}</span>
                      {access.admin && <span>Giá nhập cuối: {formatVndDecimal(unit.referencePrice)}</span>}</span>
                    <span className="receipt-entry-result-facts">{unit.onHand != null && <span>Tồn: {unit.onHand}</span>}{!item.active && <span>Ngừng kinh doanh</span>}</span>
                    {unit.id && unit.factor !== 1 && <small>Mã nhập Excel: <span className="receipt-import-code">{item.sku}:{unit.id}</span></small>}</span>
                  {added && <span className="receipt-entry-result-added"><ListToolbarIcon name="check" /><span className="sr-only">Đã có trong phiếu</span></span>}
                </button></li>;
              }))}</ul>}
            </>}</div>}
      </div>
      <div className="work-bar-actions">
        {canPrice && <Link className="text-link receipt-price-link" target="_blank" rel="noreferrer" title="Mở bảng giá ở thẻ mới" to={priceSettingsPath}><ListToolbarIcon name="tag" /> Thiết lập giá</Link>}
        {!!draft.lines.length && <ReceiptImport lines={draft.lines} disabled={disabled} onApply={importLines} />}
        <MoreMenu label="Lưu ý khi nhập hàng" icon="info" keepOpen>
          <ul className="receipt-entry-hints"><li>Phiếu tạm chưa cộng tồn kho.</li>
            <li>{access.canComplete ? 'Hoàn thành sẽ hỏi quỹ thanh toán và xác nhận trước khi nhập kho.' : 'Người có quyền sẽ hoàn thành phiếu để nhập kho.'}</li>
            <li>Mỗi phiếu tối đa 100 dòng hàng.</li></ul>
        </MoreMenu>
      </div>
    </header>
    <form className="work-body" noValidate onSubmit={submit}>
      <fieldset disabled={disabled} className="work-frame receipt-entry-lines">
        <legend className="sr-only">Dòng hàng</legend>
        {copy && <p className="work-notice">Đang sao chép phiếu. Bản sao giữ nhà cung cấp và dòng hàng; không sao chép giá, giảm giá, ghi chú hoặc thanh toán.</p>}
        <div className="work-scroll">
          {!draft.lines.length ? <div className="work-state">
            <ReceiptImport empty lines={draft.lines} disabled={disabled} onApply={importLines} />
          </div> : <table className="work-table">
            <thead><tr>
              <th scope="col"><span className="sr-only">Thao tác</span></th><th scope="col">STT</th><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
              <th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">Đơn giá</th>
              <th scope="col" className="numeric">Giảm giá</th><th scope="col" className="numeric">Thành tiền</th>
              {canPrice && <th scope="col"><span className="sr-only">Thiết lập giá</span></th>}
            </tr></thead>
            <tbody>{draft.lines.map((line, index) => <tr key={line.key} aria-label={'Dòng ' + (index + 1)}>
              <td className="receipt-entry-remove"><button type="button" aria-label={'Bỏ dòng ' + (index + 1)} title="Bỏ dòng"
                onClick={() => { setDraft(current => ({ ...current, lines: current.lines.filter(candidate => candidate.key !== line.key) })); searchInput.current?.focus(); }}>
                <ListToolbarIcon name="trash" /></button></td>
              <td className="receipt-entry-order">{index + 1}</td>
              <td className="receipt-entry-sku">{access.canViewProducts ? <Link className="text-link" target="_blank" rel="noreferrer" title="Mở hàng hóa ở thẻ mới"
                to={'/products?' + new URLSearchParams({ q: line.sku, inspect: line.productId })}>{line.sku}</Link> : <span>{line.sku}</span>}</td>
              <td className="receipt-entry-name"><strong>{line.name}</strong>{!line.active && <small> · Ngừng kinh doanh</small>}
                <input className="receipt-entry-note" aria-label={'Ghi chú dòng ' + (index + 1)} placeholder="Ghi chú…" value={line.note} maxLength={500}
                  onChange={event => changeLine(line.key, { note: event.target.value })} /></td>
              <td className="receipt-entry-unit">{line.unitName ?? 'Đơn vị cơ bản'}</td>
              <td className="numeric" data-label="Số lượng"><input className="receipt-entry-quantity" aria-label={'Số lượng ' + (index + 1)} inputMode="numeric" value={line.quantity}
                onChange={event => changeLine(line.key, { quantity: event.target.value })} /></td>
              <td className="numeric" data-label="Đơn giá"><MoneyInput className="receipt-entry-price" aria-label={'Đơn giá ' + (index + 1) + ' (₫)'} maxDigits={12} decimals={6} value={line.price}
                placeholder="Chưa nhập" onValueChange={price => changeLine(line.key, { price })} /></td>
              <td className="numeric" data-label="Giảm giá"><div className="receipt-entry-discount">
                <DiscountInput label={'Giảm dòng ' + (index + 1)} type={line.discountType} value={line.discountValue}
                  onChange={discountValue => changeLine(line.key, { discountValue })} />
                <select aria-label={'Loại giảm dòng ' + (index + 1)} value={line.discountType}
                  onChange={event => changeLine(line.key, { discountType: event.target.value as Discount })}>
                  <option value="AMOUNT">VND</option><option value="PERCENT">%</option>
                </select></div></td>
              <td className="numeric receipt-entry-amount" data-label="Thành tiền"><strong>{receiptMoney(amounts[index]?.toString())}</strong></td>
              {canPrice && <td className="receipt-entry-tag">{line.active && <button type="button" aria-label={'Thiết lập giá dòng ' + (index + 1)} title="Thiết lập giá"
                onClick={() => setPricing({ productId: line.productId, unitId: line.unitId, name: line.name })}><ListToolbarIcon name="tag" /></button>}</td>}
            </tr>)}</tbody>
          </table>}
        </div>
      </fieldset>
      <button type="button" className="filter-handle receipt-entry-side-handle" aria-label={sideOpen ? 'Thu gọn thông tin phiếu' : 'Mở thông tin phiếu'} title={sideOpen ? 'Thu gọn thông tin phiếu' : 'Mở thông tin phiếu'}
        aria-expanded={sideOpen} onClick={() => setSideOpen(open => !open)}><ListToolbarIcon name={sideOpen ? 'chevronRight' : 'chevronLeft'} /></button>
      <section className="work-frame receipt-entry-side" aria-label="Thông tin phiếu">
        <fieldset disabled={disabled} className="receipt-entry-fields">
          <legend className="sr-only">Thông tin phiếu</legend>
          <div className="receipt-entry-author">
            {access.admin ? <label className="receipt-entry-receiver"><ListToolbarIcon name="user" /><select aria-label="Người nhập" title="Người nhập" value={draft.receiverId}
              onChange={event => setDraft(current => ({ ...current, receiverId: event.target.value }))}>
              <option value="">Tôi</option>
              {draft.receiverId && !receivers.data?.some(person => person.id === draft.receiverId) &&
                <option value={draft.receiverId}>{record?.receiverName ?? 'Người nhập đã chọn'}</option>}
              {receivers.data?.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}
            </select></label> : <span><ListToolbarIcon name="user" /> {record && !copy ? record.receiverName ?? record.createdByName ?? '—' : 'Tôi'}</span>}
            <time>{receiptDateTime.format(record && !copy ? new Date(record.createdAt) : now)}</time>
          </div>
          {receivers.isError && <button type="button" className="button secondary" onClick={() => void receivers.refetch()}>Tải lại danh sách người nhập</button>}
          {draft.supplier ? <div className="receipt-entry-chosen">
            <p><strong>{draft.supplier.name}</strong>{draft.supplier.code && <small>{draft.supplier.code}</small>}</p>
            <button ref={supplierChosen} type="button" aria-label="Bỏ chọn NCC" title="Bỏ chọn NCC" onClick={() => {
              setDraft(current => ({ ...current, supplier: null }));
              requestAnimationFrame(() => supplierSearch.current?.focus());
            }}><ListToolbarIcon name="close" /></button>
          </div> : access.canSelectSupplier || access.admin ? <div ref={supplierBox} className="receipt-entry-supplier" onKeyDown={event => {
            if (event.key === 'Escape' && findingSupplier) { event.preventDefault(); setFindingSupplier(false); }
          }}>
            {access.canSelectSupplier && <input ref={supplierSearch} type="search" maxLength={100} autoComplete="off" aria-label="Tìm nhà cung cấp" placeholder="Tìm nhà cung cấp"
              value={supplierQuery} onFocus={() => setFindingSupplier(true)} onClick={() => setFindingSupplier(true)}
              onChange={event => { setSupplierQuery(event.target.value); setSupplierPage(1); setFindingSupplier(true); }}
              onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />}
            {access.admin && <button ref={supplierButton} type="button" className="receipt-entry-tool" aria-label="Thêm nhà cung cấp" title="Thêm nhà cung cấp"
              onClick={() => { setFindingSupplier(false); setAddingSupplier(true); }}><ListToolbarIcon name="plus" /></button>}
            {findingSupplier && access.canSelectSupplier && <div className="list-toolbar-popover receipt-entry-directory">
              {candidates.error ? <ReceiptRetry error={candidates.error} onRetry={() => void candidates.refetch()} /> :
                candidates.isPending ? <p role="status">Đang tải danh bạ…</p> : candidates.data?.items.length
                  ? <div className="receipt-entry-options">{candidates.data.items.map(supplier => <button type="button" key={supplier.id} onClick={() => {
                    setDraft(current => ({ ...current, supplier })); setFindingSupplier(false); setSupplierQuery(''); setSupplierPage(1);
                    requestAnimationFrame(() => supplierChosen.current?.focus());
                  }}><strong>{supplier.name}</strong>{supplier.code && <small>{supplier.code}</small>}</button>)}</div> : <p>Không tìm thấy nhà cung cấp.</p>}
              {(supplierPage > 1 || (candidates.data?.total ?? 0) > supplierPage * 20) && <div className="receipt-actions">
                <button type="button" className="button secondary" disabled={supplierPage <= 1} onClick={() => setSupplierPage(page => page - 1)}>Trang trước</button>
                <button type="button" className="button secondary" disabled={(candidates.data?.total ?? 0) <= supplierPage * 20 || supplierPage >= 10000}
                  onClick={() => setSupplierPage(page => page + 1)}>Trang sau</button>
              </div>}
            </div>}
          </div> : <p className="receipt-caption">Chưa chọn nhà cung cấp</p>}
          <dl className="work-totals">
            <div><dt>Mã phiếu nhập</dt><dd>{record && !copy ? record.code : <span className="receipt-entry-auto">Mã phiếu tự động</span>}</dd></div>
            <div><dt>Trạng thái</dt><dd>Phiếu tạm</dd></div>
            <div><dt>Tổng tiền hàng ({quantityTotal})</dt><dd>{receiptMoney(total?.toString())}</dd></div>
          </dl>
          <div className="receipt-entry-money"><span id="receipt-entry-discount">Giảm giá</span>
            <div className="receipt-entry-discount" role="group" aria-labelledby="receipt-entry-discount">
              <DiscountInput label="Giảm toàn phiếu" type={draft.discountType} value={draft.discountValue}
                onChange={discountValue => setDraft(current => ({ ...current, discountValue }))} />
              <select aria-label="Loại giảm toàn phiếu" value={draft.discountType}
                onChange={event => setDraft(current => ({ ...current, discountType: event.target.value as Discount }))}>
                <option value="AMOUNT">VND</option><option value="PERCENT">%</option>
              </select></div></div>
          <dl className="receipt-entry-money" data-total><div><dt>Cần trả nhà cung cấp</dt><dd>{receiptMoney(finalTotal?.toString())}</dd></div></dl>
          {access.canComplete && <>
            <label className="receipt-entry-money"><span>Tiền trả nhà cung cấp</span>
              <MoneyInput className="receipt-entry-paid" value={paid} aria-invalid={finalTotal !== undefined && !validPaid || undefined}
                onValueChange={setPaid} /></label>
            <dl className="work-totals"><div><dt>Tính vào công nợ</dt>
              <dd>{receiptMoney(validPaid ? (finalTotal! - BigInt(paidVnd)).toString() : undefined)}</dd></div></dl>
          </>}
          <label className="field"><span className="sr-only">Ghi chú phiếu</span><textarea maxLength={500} rows={3} placeholder="Ghi chú" value={draft.note}
            onChange={event => setDraft(current => ({ ...current, note: event.target.value }))} /></label>
        </fieldset>
        <div className="receipt-entry-foot">
          {error && <p role="alert" className="status-error">{error}</p>}
          {mutation.error && <p role="alert" className="status-error">{uncertain
            ? 'Chưa xác nhận kết quả. Thử lại đúng yêu cầu này để không tạo trùng.'
            : mutation.error instanceof ReceiptProblem ? mutation.error.message : 'Không lưu được phiếu. Dữ liệu đang nhập vẫn còn.'}</p>}
          <div className="receipt-entry-submit">
            <button type="submit" className={access.canComplete && !uncertain ? 'button secondary' : 'button'} disabled={mutation.isPending || !!posting || !draft.lines.length}>
              {mutation.isPending ? 'Đang lưu…' : uncertain ? 'Kiểm tra lại' : 'Lưu tạm'}
            </button>
            {access.canComplete && !uncertain && <button type="button" className="button" disabled={disabled || !draft.lines.length} onClick={() => save(true)}>Hoàn thành</button>}
          </div>
        </div>
      </section>
    </form>

    {pricing && <ProductPriceDialog target={pricing} close={() => setPricing(null)} />}
    {posting && <ReceiptPostingDialog row={posting} initialPaid={paidVnd} onClose={() => leave(posting)} onDone={() => leave(posting)} />}
    {addingSupplier && access.admin && <SupplierEditor keys={prefs}
      onClose={() => { setAddingSupplier(false); requestAnimationFrame(() => supplierButton.current?.focus()); }}
      onSaved={supplier => {
        setAddingSupplier(false); setSupplierQuery(''); setSupplierPage(1); setDraft(current => ({ ...current, supplier }));
        void cache.invalidateQueries({ queryKey: prefs.lists });
        void cache.invalidateQueries({ queryKey: ['receipt-workspace-suppliers', access.accountId] });
        requestAnimationFrame(() => supplierChosen.current?.focus());
      }} />}
  </div>;
}
