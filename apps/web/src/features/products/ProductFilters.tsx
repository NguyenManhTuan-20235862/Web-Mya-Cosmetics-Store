import { useId, useState } from 'react';
import type { ProductFacet, ProductFacetKey } from './product-catalog.js';
import { dateRange, isValidDateRange } from './product-date.js';

const stockOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Còn hàng' },
  { value: 'out', label: 'Hết hàng' },
  { value: 'below-min', label: 'Dưới định mức' },
  { value: 'low-stock', label: 'Sắp hết hàng' },
  { value: 'above-max', label: 'Vượt định mức' },
  { value: 'range', label: 'Khoảng tùy chỉnh' },
] as const;
type StockFilter = typeof stockOptions[number]['value'];

export function isStockFilter(value: string | null): value is StockFilter {
  return stockOptions.some(option => option.value === value);
}

function isStockBound(value: string) {
  return /^[+-]?\d+$/u.test(value) && Number(value) >= -2_147_483_648 && Number(value) <= 2_147_483_647;
}

export function isStockRange(from: string, to: string) {
  return Boolean(from || to) && (!from || isStockBound(from)) && (!to || isStockBound(to)) &&
    (!from || !to || Number(from) <= Number(to));
}

type ProductFiltersProps = {
  children?: React.ReactNode;
  id: string;
  expanded: boolean;
  stock: StockFilter;
  facets: readonly ActiveFacet[];
  filtered: boolean;
  onReset: () => void;
  onStock: (stock: Exclude<StockFilter, 'range'>) => void;
  stockFrom?: string;
  stockTo?: string;
  onStockRange?: (from: string, to: string) => void;
  unitStatus?: 'unassigned' | undefined;
  onUnitStatus?: ((status: string) => void) | undefined;
  businessStatus?: 'active' | 'inactive' | 'all';
  onBusinessStatus?: ((status: string) => void) | undefined;
  directSale?: 'yes' | 'no' | undefined;
  onDirectSale?: ((value: string) => void) | undefined;
  onFacet: (key: ProductFacetKey, value: string) => void;
  createdDateFilter?: { from: string; to: string; onChange: (from: string, to: string) => void } | undefined;
};

type ActiveFacet = ProductFacet & { value: string };
const sampleChoices = ['Tất cả', 'Có', 'Không'] as const;

export function ProductFilters({
  children,
  id, expanded, stock, facets, filtered, onReset, onStock, stockFrom = '', stockTo = '', onStockRange, onFacet, unitStatus, onUnitStatus,
  businessStatus, onBusinessStatus, directSale, onDirectSale, createdDateFilter,
}: ProductFiltersProps) {
  const [rangeDraft, setRangeDraft] = useState<{ from: string; to: string } | null>(null);
  const range = rangeDraft ?? { from: stockFrom, to: stockTo };
  const rangeValid = isStockRange(range.from, range.to);
  const [category, ...additionalFacets] = facets;
  const preview = Boolean(category);
  const shownStock = rangeDraft === null ? stock : 'range';
  return (
    <aside className={preview ? 'list-filter-panel' : 'work-filter'} id={id} data-preview={preview} data-expanded={expanded} hidden={!preview && !expanded}
      aria-labelledby={id + '-heading'}>
      <h2 id={id + '-heading'} className="sr-only">Bộ lọc</h2>
      {category && <FacetField facet={category} onChange={onFacet} createAction />}
      {children}
      <label className="field">
        <span className="product-filter-title">Tồn kho</span>
        {preview && <span className="product-filter-caption" aria-hidden="true">Tiêu chí tồn</span>}
        <select value={shownStock} onChange={event => {
          const value = event.target.value;
          if (!isStockFilter(value)) return;
          if (value === 'range') setRangeDraft({ from: stockFrom, to: stockTo });
          else { setRangeDraft(null); onStock(value); }
        }}>
          {stockOptions.filter(option => !preview || ['all', 'in', 'out'].includes(option.value)).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {shownStock === 'range' && onStockRange && !preview && <form className="product-date-filters" onSubmit={event => {
        event.preventDefault();
        if (rangeValid) {
          onStockRange(range.from ? String(Number(range.from)) : '', range.to ? String(Number(range.to)) : '');
          setRangeDraft(null);
        }
      }}>
        <label className="field">Tồn từ<input aria-label="Tồn từ" value={range.from}
          onChange={event => setRangeDraft({ ...range, from: event.target.value })} /></label>
        <label className="field">Tồn đến<input aria-label="Tồn đến" value={range.to}
          onChange={event => setRangeDraft({ ...range, to: event.target.value })} /></label>
        {!rangeValid && <p className="status-error" role="alert">Nhập ít nhất một cận nguyên từ −2.147.483.648 đến 2.147.483.647. Tồn từ phải nhỏ hơn hoặc bằng tồn đến.</p>}
        <button className="button secondary" type="submit" disabled={!rangeValid}>Áp dụng khoảng tồn</button>
      </form>}
      {onUnitStatus && (
        <label className="field">
          <span className="product-filter-title">Đơn vị tính</span>
          <select value={unitStatus ?? ''} onChange={event => onUnitStatus(event.target.value)}>
            <option value="">Tất cả</option>
            <option value="unassigned">Chưa gán đơn vị</option>
          </select>
        </label>
      )}
      {onBusinessStatus && (
        <label className="field">
          <span className="product-filter-title">Trạng thái hàng hóa</span>
          <select aria-label="Trạng thái hàng hóa" value={businessStatus ?? 'active'} onChange={event => onBusinessStatus(event.target.value)}>
            <option value="all">Tất cả</option>
            <option value="active">Đang kinh doanh</option>
            <option value="inactive">Ngừng kinh doanh</option>
          </select>
        </label>
      )}
      {onDirectSale && (
        <label className="field">
          <span className="product-filter-title">Bán trực tiếp</span>
          <select aria-label="Bán trực tiếp" value={directSale ?? ''} onChange={event => onDirectSale(event.target.value)}>
            <option value="">Tất cả</option>
            <option value="yes">Có</option>
            <option value="no">Không</option>
          </select>
        </label>
      )}
      {createdDateFilter && <CreatedDateFilter {...createdDateFilter} />}
      {additionalFacets.map(facet =>
        facet.key === 'createdOn' || facet.key === 'expectedOut'
          ? <DateFacetField key={facet.key} facet={facet} onChange={onFacet} />
          : <FacetField key={facet.key} facet={facet} onChange={onFacet} />)}
      {preview && (
        <>
          <SampleChoiceGroup label="Bảo hành, bảo trì" />
          <SampleChoiceGroup label="Bán trực tiếp" />
          <SampleChoiceGroup label="Liên kết kênh bán" />
          <label className="field">
            <span className="product-filter-title">Trạng thái hàng hóa</span>
            <select defaultValue="active">
              <option value="active">Hàng đang kinh doanh</option>
              <option value="inactive">Hàng ngừng kinh doanh</option>
              <option value="all">Tất cả</option>
            </select>
          </label>
        </>
      )}
      {filtered && <button type="button" className="button secondary" onClick={() => { setRangeDraft(null); onReset(); }}>Xóa bộ lọc</button>}
    </aside>
  );
}

const presetChoices = [
  { key: 'today', label: 'Hôm nay' }, { key: 'yesterday', label: 'Hôm qua' },
  { key: 'thisWeek', label: 'Tuần này' }, { key: 'lastWeek', label: 'Tuần trước' },
  { key: 'thisMonth', label: 'Tháng này' }, { key: 'lastMonth', label: 'Tháng trước' },
  { key: 'thisQuarter', label: 'Quý này' }, { key: 'lastQuarter', label: 'Quý trước' },
  { key: 'thisYear', label: 'Năm này' }, { key: 'lastYear', label: 'Năm trước' },
  { key: 'last7Days', label: '7 ngày gần đây' }, { key: 'last30Days', label: '30 ngày gần đây' },
];

function CreatedDateFilter({ from, to, onChange }: NonNullable<ProductFiltersProps['createdDateFilter']>) {
  const [draft, setDraft] = useState<{ from: string; to: string } | null>(null);
  const now = new Date();
  const selected = presetChoices.find(({ key }) => {
    const range = dateRange(key, now);
    return range?.from === from && range?.to === to;
  });
  const option = draft ? 'custom' : selected?.key ?? (from || to ? 'custom' : '');
  const dates = draft ?? { from, to };
  const valid = isValidDateRange(dates.from, dates.to);
  return (
    <div className="field product-filter-facet">
      <label className="field">
        <span className="product-filter-title">Thời gian tạo</span>
        <select value={option} onChange={event => {
          const value = event.target.value;
          if (value === 'custom') {
            setDraft({ from, to });
          } else {
            const range = dateRange(value, now);
            setDraft(null);
            onChange(range?.from ?? '', range?.to ?? '');
          }
        }}>
          <option value="">Toàn thời gian</option>
          {presetChoices.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          <option value="custom">Tùy chỉnh</option>
        </select>
      </label>
      {option === 'custom' && (
        <form className="product-date-filters" onSubmit={event => {
          event.preventDefault();
          if (valid) {
            setDraft(null);
            onChange(dates.from, dates.to);
          }
        }}>
          <label className="field">Từ ngày<input type="date" value={dates.from}
            onChange={event => setDraft({ ...dates, from: event.target.value })} /></label>
          <label className="field">Đến ngày<input type="date" value={dates.to}
            onChange={event => setDraft({ ...dates, to: event.target.value })} /></label>
          {!valid && <p className="status-error" role="alert">Khoảng ngày không hợp lệ.</p>}
          <button className="button secondary" type="submit" disabled={!valid}>Áp dụng ngày tạo</button>
        </form>
      )}
    </div>
  );
}

const samplePlaceholders: Partial<Record<ProductFacetKey, string>> = {
  category: 'Chọn nhóm hàng',
  supplier: 'Chọn nhà cung cấp',
  location: 'Chọn vị trí',
};

type FacetFieldProps = { facet: ActiveFacet; onChange: ProductFiltersProps['onFacet'] };

function FacetField({ facet, onChange, createAction = false }: FacetFieldProps & { createAction?: boolean }) {
  const fieldId = useId();
  return (
    <div className="field product-filter-facet">
      <div className="product-filter-field-heading">
        <label className="product-filter-title" htmlFor={fieldId}>{facet.label}</label>
        {createAction && <button type="button" className="product-filter-create" disabled>Tạo mới</button>}
      </div>
      <select id={fieldId} value={facet.value} data-placeholder={!facet.value}
        onChange={event => onChange(facet.key, event.target.value)}>
        <option value="">{samplePlaceholders[facet.key] ?? facet.allLabel}</option>
        {facet.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
}

function DateFacetField({ facet, onChange }: FacetFieldProps) {
  const group = useId();
  const [customWithoutValue, setCustomWithoutValue] = useState(false);
  const custom = Boolean(facet.value) || customWithoutValue;
  return (
    <fieldset className="product-date-filters">
      <legend className="product-filter-title">{facet.label}</legend>
      <label className="list-date-choice">
        <input type="radio" name={group} checked={!custom} onChange={() => {
          setCustomWithoutValue(false);
          onChange(facet.key, '');
        }} />
        <span className="list-date-control">Toàn thời gian <span aria-hidden="true">›</span></span>
      </label>
      <label className="list-date-choice">
        <input type="radio" name={group} checked={custom} onChange={() => setCustomWithoutValue(true)} />
        <span className="list-date-control">Tùy chỉnh <span className="list-calendar-mark" aria-hidden="true" /></span>
      </label>
      {custom && (
        <div className="field list-date-options">
          <select aria-label={facet.label} value={facet.value} onChange={event => {
            setCustomWithoutValue(!event.target.value);
            onChange(facet.key, event.target.value);
          }}>
            <option value="">Chọn thời gian</option>
            {facet.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      )}
    </fieldset>
  );
}

function SampleChoiceGroup({ label }: { label: string }) {
  const group = useId();
  return (
    <fieldset className="product-sample-choice">
      <legend className="product-filter-title">{label}</legend>
      <div>
        {sampleChoices.map((choice, index) => (
          <label key={choice}>
            <input className="sr-only" type="radio" name={group} defaultChecked={index === 0} />
            <span>{choice}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
