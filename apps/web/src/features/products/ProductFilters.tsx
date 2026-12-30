import { useId, useState } from 'react';
import { FilterDate } from '../../app/FilterDate.js';
import type { ProductFacet, ProductFacetKey } from './product-catalog.js';
import { dateRange, isValidDateRange } from './product-date.js';

const stockOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'below-min', label: 'Dưới định mức tồn' },
  { value: 'above-max', label: 'Vượt định mức tồn' },
  { value: 'in', label: 'Còn hàng trong kho' },
  { value: 'out', label: 'Hết hàng trong kho' },
  { value: 'low-stock', label: 'Sắp hết hàng' },
  { value: 'range', label: 'Tùy chỉnh giá trị tồn' },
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
  /** Nhóm hàng và Dự kiến hết hàng đứng quanh ô Tồn kho; các danh mục còn lại đứng sau ngày tạo. */
  category?: React.ReactNode;
  forecast?: React.ReactNode;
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
  children, category: categoryFilter, forecast,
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
      {categoryFilter}
      <label className="field">
        <span className="product-filter-title">Tồn kho</span>
        <span className="product-filter-caption" aria-hidden="true">Tiêu chí tồn</span>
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
      {forecast}
      {createdDateFilter && <CreatedDateFilter {...createdDateFilter} />}
      {children}
      {onDirectSale && <PillChoice label="Bán trực tiếp" value={directSale ?? ''} onChange={onDirectSale}
        options={[['', 'Tất cả'], ['yes', 'Có'], ['no', 'Không']]} />}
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
          <select value={businessStatus ?? 'active'} onChange={event => onBusinessStatus(event.target.value)}>
            <option value="all">Tất cả</option>
            <option value="active">Hàng đang kinh doanh</option>
            <option value="inactive">Hàng ngừng kinh doanh</option>
          </select>
        </label>
      )}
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

const createdGroups = [
  { title: 'Theo ngày', items: [['today', 'Hôm nay'], ['yesterday', 'Hôm qua']] },
  { title: 'Theo tuần', items: [['thisWeek', 'Tuần này'], ['lastWeek', 'Tuần trước'], ['last7Days', '7 ngày qua']] },
  { title: 'Theo tháng', items: [['thisMonth', 'Tháng này'], ['lastMonth', 'Tháng trước'], ['last30Days', '30 ngày qua']] },
  { title: 'Theo quý', items: [['thisQuarter', 'Quý này'], ['lastQuarter', 'Quý trước']] },
  { title: 'Theo năm', items: [['thisYear', 'Năm nay'], ['lastYear', 'Năm trước']] },
] as const;

function CreatedDateFilter({ from, to, onChange }: NonNullable<ProductFiltersProps['createdDateFilter']>) {
  const now = new Date();
  // Hai khoảng có thể trùng ngày (như Tháng này và Quý này đầu quý), nên nhớ khoảng vừa bấm.
  const [picked, setPicked] = useState('');
  const matches = (key: string) => {
    const range = dateRange(key, now);
    return range?.from === from && range?.to === to;
  };
  const preset = !from && !to ? '' : picked && (picked === 'custom' || matches(picked)) ? picked
    : createdGroups.flatMap(group => group.items.map(([key]) => key as string)).find(matches) ?? 'custom';
  return <FilterDate label="Thời gian tạo" groups={createdGroups} preset={preset} from={from} to={to} isValid={isValidDateRange}
    onPreset={key => {
      const range = dateRange(key, now);
      setPicked(key);
      onChange(range?.from ?? '', range?.to ?? '');
    }}
    onRange={(start, end) => { setPicked('custom'); onChange(start, end); }} />;
}

function PillChoice({ label, value, options, onChange }: {
  label: string; value: string; options: readonly (readonly [value: string, label: string])[]; onChange: (value: string) => void;
}) {
  const group = useId();
  return <fieldset><legend>{label}</legend><div className="filter-pills">
    {options.map(([key, text]) => <label key={key} className="filter-pill">
      <input type="radio" name={group} checked={value === key} onChange={() => onChange(key)} />{text}</label>)}
  </div></fieldset>;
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
