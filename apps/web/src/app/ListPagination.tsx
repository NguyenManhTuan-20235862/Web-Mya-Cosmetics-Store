import { useState } from 'react';

export const listPageSizes = [15, 30, 50, 100] as const;
const formatCount = new Intl.NumberFormat('vi-VN');

type ListPaginationProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  pageSizes?: readonly number[];
  secondaryTotal?: number | undefined;
  label: string;
  itemLabel: string;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
};

export function ListPagination({ page, pageCount, pageSize, total, label, itemLabel, onPage, onPageSize,
  pageSizes = listPageSizes, secondaryTotal }: ListPaginationProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const firstPage = page === 1;
  const lastPage = page === pageCount;

  function goToPage(value: string) {
    setDraft(null);
    const next = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(next)) return;
    const target = Math.min(pageCount, Math.max(1, next));
    if (target !== page) onPage(target);
  }

  return (
    <nav className="list-pagination" aria-label={label}>
      <label className="list-page-size">
        Hiển thị
        <select aria-label="Hiển thị số dòng mỗi trang" value={pageSize} onChange={event => onPageSize(Number(event.target.value))}>
          {pageSizes.map(size => <option key={size} value={size}>{size} dòng</option>)}
        </select>
      </label>
      <div className="list-page-navigation">
        <PageArrow label="Trang đầu" direction="back" edge disabled={firstPage} onClick={() => onPage(1)} />
        <PageArrow label="Trang trước" direction="back" disabled={firstPage} onClick={() => onPage(page - 1)} />
        <input type="text" inputMode="numeric" aria-label="Số trang" value={draft ?? String(page)}
          disabled={pageCount === 1} onChange={event => setDraft(event.target.value)} onBlur={() => setDraft(null)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              goToPage(event.currentTarget.value.trim());
            }
            if (event.key === 'Escape') setDraft(null);
          }} />
        <PageArrow label="Trang sau" direction="forward" disabled={lastPage} onClick={() => onPage(page + 1)} />
        <PageArrow label="Trang cuối" direction="forward" edge disabled={lastPage} onClick={() => onPage(pageCount)} />
      </div>
      <p className="list-page-count" aria-live="polite">
        {total ? `${formatCount.format(start)} – ${formatCount.format(end)} trong ${formatCount.format(total)} ${itemLabel}` : `0 ${itemLabel}`}
        {secondaryTotal !== undefined && ` · ${formatCount.format(secondaryTotal)} SKU`}
      </p>
    </nav>
  );
}

/** Phân trang khi API chỉ báo còn trang sau, không có tổng số dòng. */
export function ListStepper({ page, pageSize, pageSizes, hasNext, label, onPage, onPageSize }: {
  page: number; hasNext: boolean; label: string; onPage: (page: number) => void;
  /** Bỏ trống cả ba khi API trả số dòng cố định mỗi trang. */
  pageSize?: number; pageSizes?: readonly number[]; onPageSize?: (size: number) => void;
}) {
  return <nav className="list-pagination" aria-label={label}>
    {pageSizes && onPageSize && <label className="list-page-size">
      Hiển thị
      <select aria-label="Hiển thị số dòng mỗi trang" value={pageSize} onChange={event => onPageSize(Number(event.target.value))}>
        {pageSizes.map(size => <option key={size} value={size}>{size} dòng</option>)}
      </select>
    </label>}
    <div className="list-page-navigation">
      <PageArrow label="Trang trước" direction="back" disabled={page <= 1} onClick={() => onPage(page - 1)} />
      <span aria-live="polite">Trang {page}</span>
      <PageArrow label="Trang sau" direction="forward" disabled={!hasNext} onClick={() => onPage(page + 1)} />
    </div>
  </nav>;
}

type PageArrowProps = {
  label: string;
  direction: 'back' | 'forward';
  edge?: boolean;
  disabled: boolean;
  onClick: () => void;
};

function PageArrow({ label, direction, edge, disabled, onClick }: PageArrowProps) {
  return (
    <button type="button" className="button secondary list-page-arrow" aria-label={label} title={label}
      disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true" data-direction={direction}>
        <path d="m9 6 6 6-6 6" />
        {edge && <path d="M18 6v12" />}
      </svg>
    </button>
  );
}
