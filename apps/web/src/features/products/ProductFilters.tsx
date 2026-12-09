import { useId, useState } from 'react';
import type { ProductFacet, ProductFacetKey } from './product-catalog.js';

const stockOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in', label: 'Còn hàng' },
  { value: 'out', label: 'Hết hàng' },
] as const;
type StockFilter = typeof stockOptions[number]['value'];

export function isStockFilter(value: string | null): value is StockFilter {
  return value === 'all' || value === 'in' || value === 'out';
}

type ProductFiltersProps = {
  id: string;
  expanded: boolean;
  stock: StockFilter;
  facets: readonly ActiveFacet[];
  filtered: boolean;
  onReset: () => void;
  onStock: (stock: StockFilter) => void;
  unitStatus?: 'unassigned' | undefined;
  onUnitStatus?: ((status: string) => void) | undefined;
  onFacet: (key: ProductFacetKey, value: string) => void;
};

type ActiveFacet = ProductFacet & { value: string };
const sampleChoices = ['Tất cả', 'Có', 'Không'] as const;

export function ProductFilters({
  id, expanded, stock, facets, filtered, onReset, onStock, onFacet, unitStatus, onUnitStatus,
}: ProductFiltersProps) {
  const [category, ...additionalFacets] = facets;
  const preview = Boolean(category);
  return (
    <aside className="list-filter-panel" id={id} data-preview={preview} data-expanded={expanded}
      aria-labelledby={id + '-heading'}>
      <h2 id={id + '-heading'} className="sr-only">Bộ lọc</h2>
      {category && <FacetField facet={category} onChange={onFacet} createAction />}
      <label className="field">
        <span className="product-filter-title">Tồn kho</span>
        {preview && <span className="product-filter-caption" aria-hidden="true">Tiêu chí tồn</span>}
        <select value={stock} onChange={event => {
          const value = event.target.value;
          if (isStockFilter(value)) onStock(value);
        }}>
          {stockOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {onUnitStatus && (
        <label className="field">
          <span className="product-filter-title">Đơn vị tính</span>
          <select value={unitStatus ?? ''} onChange={event => onUnitStatus(event.target.value)}>
            <option value="">Tất cả</option>
            <option value="unassigned">Chưa gán đơn vị</option>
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
      {filtered && <button type="button" className="button secondary" onClick={onReset}>Xóa bộ lọc</button>}
    </aside>
  );
}

const samplePlaceholders: Partial<Record<ProductFacetKey, string>> = {
  category: 'Chọn nhóm hàng',
  supplier: 'Chọn nhà cung cấp',
  location: 'Chọn vị trí',
  productType: 'Chọn loại hàng',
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
