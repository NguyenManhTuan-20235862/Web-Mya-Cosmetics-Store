import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ListPagination, listPageSizes } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { ReceiptCreatePreview } from './ReceiptCreatePreview.js';
import { ReceiptPreviewDetail } from './ReceiptPreviewDetail.js';
import { ReceiptPreviewFilters, ReceiptPreviewToolbar, receiptFilterKeys, type ReceiptFilterKey } from './ReceiptPreviewTools.js';
import {
  defaultReceiptStatuses, formatReceiptDate, formatReceiptMoney, receiptAmountDue, receiptStatuses,
  sampleReceiptMonth, sampleReceipts, type ReceiptStatus,
} from './receiving-preview-data.js';
import './receiving-preview.css';

export default function ReceiptsPreview({ creating, listPath, createPath }: {
  creating: boolean; listPath: string; createPath: string;
}) {
  return creating ? <ReceiptCreatePreview listPath={listPath} /> : <ReceiptListPreview createPath={createPath} />;
}

function normalized(value: string) {
  return value.trim().toLocaleLowerCase('vi');
}

function ReceiptListPreview({ createPath }: { createPath: string }) {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [hideDesktopFilters, setHideDesktopFilters] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [selected, setSelected] = useState(() => new Set<string>());
  const [starred, setStarred] = useState(() => new Set<string>());
  const filterId = useId();
  const detailId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const value = (key: ReceiptFilterKey) => params.get(key) ?? '';
  const query = normalized(value('q'));
  const item = normalized(value('item'));
  const supplier = normalized(value('supplier'));
  const invoice = normalized(value('invoice'));
  const creator = value('creator');
  const receiver = value('receiver');
  const from = value('from');
  const to = value('to');
  const customPeriod = value('period') === 'custom' || Boolean(from || to);
  const statuses = new Set(params.has('status') ? value('status').split(',') : defaultReceiptStatuses);
  const filtered = sampleReceipts.filter(receipt =>
    statuses.has(receipt.status) && (!creator || receipt.creator === creator) && (!receiver || receipt.receiver === receiver) &&
    (customPeriod ? (!from || receipt.date >= from) && (!to || receipt.date <= to) : receipt.date.startsWith(sampleReceiptMonth)) &&
    normalized(receipt.code).includes(query) && normalized(receipt.invoice).includes(invoice) &&
    normalized(`${receipt.supplierCode} ${receipt.supplier}`).includes(supplier) &&
    (!item || receipt.lines.some(({ product }) => normalized(`${product.sku} ${product.name}`).includes(item))));
  const pageSize = listPageSizes.find(size => String(size) === params.get('pageSize')) ?? listPageSizes[0];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) ? Math.min(pageCount, Math.max(1, requested)) : 1;
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalDue = filtered.reduce((sum, receipt) => sum + receiptAmountDue(receipt), 0);
  const selectedCount = visible.filter(receipt => selected.has(receipt.code)).length;
  const allSelected = visible.length > 0 && selectedCount === visible.length;
  const filterToggleLabel = hideDesktopFilters ? 'Hiện bộ lọc' : 'Ẩn bộ lọc';

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [params]);

  function updateFilters(changes: Partial<Record<ReceiptFilterKey, string | null>>, replace = false) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const key of receiptFilterKeys) {
        if (!(key in changes)) continue;
        const nextValue = changes[key];
        if (nextValue === null || nextValue === undefined) next.delete(key);
        else next.set(key, nextValue);
      }
      next.delete('page');
      return next;
    }, { replace });
  }

  function updateFilter(key: ReceiptFilterKey, nextValue: string) {
    if (key === 'period' && !nextValue) {
      updateFilters({ period: null, from: null, to: null });
      return;
    }
    updateFilters({ [key]: nextValue || null }, key === 'q' || key === 'invoice');
  }

  function updateStatus(status: ReceiptStatus, checked: boolean) {
    const next = new Set(statuses);
    if (checked) next.add(status);
    else next.delete(status);
    const isDefault = next.size === defaultReceiptStatuses.length && defaultReceiptStatuses.every(item => next.has(item));
    updateFilters({ status: isDefault ? null : Array.from(next).join(',') });
  }

  function resetFilters() {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const key of [...receiptFilterKeys, 'page']) next.delete(key);
      return next;
    });
  }

  function changePage(nextPage: number) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (nextPage === 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  }

  function changePageSize(size: number) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete('page');
      if (size === listPageSizes[0]) next.delete('pageSize');
      else next.set('pageSize', String(size));
      return next;
    });
  }

  function toggleReceipt(code: string) {
    setExpandedCode(previous => previous === code ? null : code);
  }

  function selectRows(codes: readonly string[], checked: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      for (const code of codes) {
        if (checked) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }

  function toggleStar(code: string) {
    setStarred(previous => {
      const next = new Set(previous);
      if (!next.delete(code)) next.add(code);
      return next;
    });
  }

  return (
    <div className="receipt-preview list-layout viewport-workspace" data-desktop-filters-hidden={hideDesktopFilters}>
      <header className="page-heading receipt-preview-heading">
        <h1>Nhập hàng</h1>
        <p>Dữ liệu mẫu</p>
      </header>
      <ReceiptPreviewToolbar createPath={createPath} search={params.toString()} filterId={filterId} filtersOpen={filtersOpen}
        value={value} onToggle={() => setFiltersOpen(open => !open)} onQuery={query => updateFilter('q', query)}
        onSearch={search => updateFilters({
          q: search.q.trim() || null, item: search.item.trim() || null,
          supplier: search.supplier.trim() || null, invoice: search.invoice.trim() || null,
        })} />
      <div className="list-filter-slot">
        <button type="button" className="button secondary list-desktop-filter-toggle"
          aria-label={filterToggleLabel} title={filterToggleLabel} aria-controls={filterId}
          aria-expanded={!hideDesktopFilters} onClick={() => setHideDesktopFilters(hidden => !hidden)}>
          <span className="list-filter-chevron" aria-hidden="true" />
        </button>
        <ReceiptPreviewFilters id={filterId} open={filtersOpen} value={value} status={statuses} onFilter={updateFilter}
          onStatus={updateStatus} onReset={resetFilters} canReset={receiptFilterKeys.some(key => params.has(key))} />
      </div>
      <section className="receipt-preview-results" aria-label="Danh sách phiếu nhập">
        <div className="table-scroll receipt-preview-scroll" ref={scroller} role="region"
          aria-label="Bảng phiếu nhập có thể cuộn" tabIndex={0}>
          <table className="data-table receipt-preview-table">
            <colgroup>
              <col className="receipt-control-col" span={2} />
              <col /><col /><col /><col className="receipt-supplier-col" /><col /><col />
            </colgroup>
            <thead><tr>
              <th scope="col" className="receipt-row-control">
                <label className="receipt-check">
                  <input type="checkbox" aria-label="Chọn tất cả phiếu trên trang" checked={allSelected} disabled={!visible.length}
                    ref={input => { if (input) input.indeterminate = selectedCount > 0 && !allSelected; }}
                    onChange={event => selectRows(visible.map(receipt => receipt.code), event.target.checked)} />
                </label>
              </th>
              <th scope="col" aria-label="Đánh dấu sao" className="receipt-row-control"><ListToolbarIcon name="star" /></th>
              <th scope="col">Mã nhập hàng</th><th scope="col">Thời gian</th><th scope="col">Mã NCC</th>
              <th scope="col">Nhà cung cấp</th><th scope="col" className="numeric">Cần trả NCC</th><th scope="col">Trạng thái</th>
            </tr></thead>
            {!!visible.length && (
              <tbody className="receipt-table-summary"><tr>
                <th scope="row" colSpan={6} aria-label="Tổng cần trả nhà cung cấp" />
                <td className="numeric">{formatReceiptMoney(totalDue)}</td><td />
              </tr></tbody>
            )}
            {visible.map(receipt => {
              const expanded = receipt.code === expandedCode;
              const due = receiptAmountDue(receipt);
              return (
                <tbody key={receipt.code} data-expanded={expanded}>
                  <tr className="receipt-preview-row" data-checked={selected.has(receipt.code)} onClick={event => {
                    if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleReceipt(receipt.code);
                  }}>
                    <td className="receipt-row-control">
                      <label className="receipt-check">
                        <input type="checkbox" aria-label={`Chọn ${receipt.code}`} checked={selected.has(receipt.code)}
                          onChange={event => selectRows([receipt.code], event.target.checked)} />
                      </label>
                    </td>
                    <td className="receipt-row-control">
                      <button type="button" className="receipt-star" aria-label={`Đánh dấu sao ${receipt.code}`}
                        aria-pressed={starred.has(receipt.code)} onClick={() => toggleStar(receipt.code)}>
                        <ListToolbarIcon name="star" />
                      </button>
                    </td>
                    <td><button type="button" className="receipt-code" aria-expanded={expanded}
                      aria-controls={expanded ? detailId : undefined} onClick={() => toggleReceipt(receipt.code)}>
                      {receipt.code}
                    </button></td>
                    <td><time dateTime={`${receipt.date}T${receipt.time}:00+07:00`}>
                      {formatReceiptDate(receipt.date)} {receipt.time}
                    </time></td>
                    <td>{receipt.supplierCode}</td><td>{receipt.supplier}</td>
                    <td className="numeric receipt-amount-due" data-zero={due === 0}>{formatReceiptMoney(due)}</td>
                    <td><span className="receipt-status" data-status={receipt.status}>{receiptStatuses[receipt.status]}</span></td>
                  </tr>
                  {expanded && <tr><td className="receipt-detail-cell" colSpan={8}>
                    <ReceiptPreviewDetail receipt={receipt} id={detailId} />
                  </td></tr>}
                </tbody>
              );
            })}
          </table>
          {!visible.length && <p className="receipt-empty" role="status">Không có phiếu nhập phù hợp.</p>}
        </div>
        <ListPagination label="Phân trang phiếu nhập" itemLabel="phiếu nhập" page={page} pageCount={pageCount}
          pageSize={pageSize} total={filtered.length} onPage={changePage} onPageSize={changePageSize} />
      </section>
    </div>
  );
}
