import { useId, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { MoneyInput } from '../../app/MoneyInput.js';
import { goodsAttributesPath, listProductAttributes, productAttributesKey } from '../attributes/attribute-catalog.js';
import { PriceListPicker } from './PriceListPicker.js';
import { UnitSetupEditor } from './UnitSetupEditor.js';
import { ProductPhotoEditor } from './ProductPhotos.js';
import { unitsKey, type Unit } from '../units/unit-catalog.js';
import {
  generateVariants, type ProductGroupInput, type VariantAttributeDraft, type VariantRowDraft,
} from './product-variants.js';

type GeneratedVariants = {
  source: VariantAttributeDraft[];
  attributes: ProductGroupInput['attributes'];
  rows: VariantRowDraft[];
};

export type ProductVariantsDraft = { attributes: VariantAttributeDraft[]; generated?: GeneratedVariants };

export function emptyVariantsDraft(): ProductVariantsDraft {
  return { attributes: [{ attributeId: '', rawValues: '' }] };
}

type ProductVariantsFieldsProps = {
  value: ProductVariantsDraft;
  onChange: (value: ProductVariantsDraft) => void;
  loadUnits: () => Promise<Unit[]>;
  baseUnitId: string;
  canManageAttributes: boolean;
  onPhotoBusy: (busy: boolean) => void;
  photoBusy: boolean;
  canSeePrice: boolean;
  canEditPrice: boolean;
};

export function ProductVariantsFields({ value, onChange, loadUnits, baseUnitId, canManageAttributes, onPhotoBusy, photoBusy, canSeePrice, canEditPrice }: ProductVariantsFieldsProps) {
  const attributes = useQuery({ queryKey: productAttributesKey, queryFn: listProductAttributes });
  const units = useQuery({ queryKey: unitsKey, queryFn: loadUnits });
  const [generationError, setGenerationError] = useState('');
  const [photoRows, setPhotoRows] = useState<string[]>([]);
  const [unitRows, setUnitRows] = useState<string[]>([]);
  const valuesHelpId = useId();
  const options = attributes.data ?? [];
  const { generated } = value;
  const rows = generated?.rows ?? [];
  const selectedCount = rows.filter(row => !row.excluded).length;

  function changeAttributes(drafts: VariantAttributeDraft[]) {
    setGenerationError('');
    onChange({ ...value, attributes: drafts });
  }

  function updateAttribute(index: number, update: Partial<VariantAttributeDraft>) {
    changeAttributes(value.attributes.map((attribute, position) => position === index ? { ...attribute, ...update } : attribute));
  }

  function generate() {
    const result = generateVariants(value.attributes, baseUnitId, rows);
    if ('error' in result) {
      setGenerationError(result.error);
      return;
    }
    setGenerationError('');
    onChange({ ...value, generated: { source: value.attributes, ...result } });
  }

  function updateRow(key: string, update: Partial<VariantRowDraft>) {
    if (!generated) return;
    onChange({
      ...value,
      generated: { ...generated, rows: rows.map(row => row.key === key ? { ...row, ...update } : row) },
    });
  }

  return (
    <>
      <section className="product-variants-fields" aria-label="Thuộc tính biến thể">
        <h3>Thuộc tính biến thể</h3>
        {attributes.isPending && <p role="status">Đang tải thuộc tính…</p>}
        {attributes.isError && (
          <div>
            <p className="status-error" role="alert">{attributes.error.message}</p>
            <button type="button" className="button secondary" onClick={() => void attributes.refetch()}>Thử lại</button>
          </div>
        )}
        {attributes.data?.length === 0 && (
          <p role="status">{canManageAttributes
            ? <>Chưa có thuộc tính. <Link to={goodsAttributesPath}>Thiết lập thuộc tính</Link></>
            : 'Chưa có thuộc tính. Liên hệ quản trị viên để tạo thuộc tính.'}</p>
        )}
        {options.length > 0 && (
          <>
            <p id={valuesHelpId} className="dialog-description">
              Nhập mỗi giá trị trên một dòng. Bạn có thể sinh tối đa 100 tổ hợp.
            </p>
            {value.attributes.map(({ attributeId, rawValues }, index) => {
              const selected = options.find(attribute => attribute.id === attributeId);
              return (
                <div className="product-variant-attribute" key={index}>
                  <label className="field">
                    Thuộc tính {index + 1}
                    <select value={attributeId} onChange={event => updateAttribute(index, {
                      attributeId: event.target.value, rawValues: '',
                    })}>
                      <option value="">Chọn thuộc tính</option>
                      {options.map(attribute => (
                        <option key={attribute.id} value={attribute.id}
                          disabled={attribute.id !== attributeId && value.attributes.some(draft => draft.attributeId === attribute.id)}>
                          {attribute.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selected && (
                    <label className="field">
                      Giá trị {selected.name}
                      <textarea rows={3} aria-describedby={valuesHelpId} value={rawValues}
                        onChange={event => updateAttribute(index, { rawValues: event.target.value })} />
                    </label>
                  )}
                  {value.attributes.length > 1 && (
                    <button type="button" className="button secondary"
                      aria-label={'Bỏ thuộc tính ' + (selected?.name ?? (index + 1))}
                      onClick={() => changeAttributes(value.attributes.filter((_, position) => position !== index))}>Bỏ</button>
                  )}
                </div>
              );
            })}
            <div className="actions">
              <button type="button" className="button secondary"
                disabled={value.attributes.length >= options.length}
                onClick={() => changeAttributes([...value.attributes, { attributeId: '', rawValues: '' }])}>Thêm thuộc tính</button>
              <button type="button" className="button secondary" disabled={!baseUnitId} onClick={generate}>
                Sinh bảng biến thể
              </button>
            </div>
            {generationError && <p className="status-error" role="alert">{generationError}</p>}
          </>
        )}
      </section>
      {generated && (
        <div className="product-variants-fields">
          <p role="status">
            {generated.source !== value.attributes
              ? 'Thuộc tính đã thay đổi. Sinh lại bảng biến thể trước khi lưu.'
              : selectedCount > 0 ? 'Sẽ lưu ' + selectedCount + ' / ' + rows.length + ' biến thể.' : 'Chọn ít nhất một biến thể để lưu.'}
          </p>
          <div className="table-scroll product-variants-table" role="region" aria-label="Bảng biến thể" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Biến thể</th>
                  <th scope="col">Mã SKU</th>
                  <th scope="col">Mã vạch <span className="sr-only">(không bắt buộc)</span></th>
                  <th scope="col" className="numeric">Giá bán (₫)</th>
                  <th scope="col">Đơn vị</th>
                  <th scope="col" className="product-variant-include">Lưu</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const label = row.values.join(' / ');
                  return (
                    <tr key={row.key}>
                      <th scope="row">{label}</th>
                      <td className="field-cell" data-label="Mã SKU">
                        <span className="field"><input aria-label={'Mã SKU ' + label} placeholder="Tự cấp nếu để trống" maxLength={64}
                          disabled={row.excluded} value={row.sku} onChange={event => updateRow(row.key, { sku: event.target.value })} /></span>
                      </td>
                      <td className="field-cell" data-label="Mã vạch">
                        <span className="field"><input aria-label={'Mã vạch ' + label} maxLength={64}
                          disabled={row.excluded} value={row.barcode} onChange={event => updateRow(row.key, { barcode: event.target.value })} /></span>
                      </td>
                      <td className="field-cell" data-label="Giá bán (₫)">
                        <span className="field"><MoneyInput className="numeric" aria-label={'Giá bán ' + label} maxDigits={12} required
                          disabled={row.excluded} value={row.salePrice} onValueChange={salePrice => updateRow(row.key, { salePrice })} /></span>
                      </td>
                      <td className="field-cell" data-label="Đơn vị">
                        <span className="field">
                          <select aria-label={'Đơn vị ' + label} disabled={row.excluded} required value={row.baseUnitId}
                            onChange={event => updateRow(row.key, { baseUnitId: event.target.value, unitDraft: undefined, specialPrices: undefined })}>
                            {units.data?.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                          </select>
                        </span>
                      </td>
                      <td className="product-variant-include">
                        <input type="checkbox" aria-label={'Lưu biến thể ' + label} checked={!row.excluded}
                          onChange={event => updateRow(row.key, { excluded: !event.target.checked })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <details hidden={generated.source !== value.attributes}>
            <summary>Đơn vị quy đổi theo biến thể</summary>
            {rows.map(row => <details key={row.key} hidden={row.excluded} onToggle={event => {
              if (event.currentTarget.open) setUnitRows(previous => previous.includes(row.key) ? previous : [...previous, row.key]);
            }}>
              <summary>{row.values.join(' / ')}</summary>
              {unitRows.includes(row.key) && <UnitSetupEditor key={row.baseUnitId || 'no-base'} baseUnitId={row.baseUnitId}
                basePrice={row.salePrice} canEditPrice={canEditPrice} canSeePrice={canSeePrice}
                onChange={unitDraft => updateRow(row.key, { unitDraft })} />}
              {unitRows.includes(row.key) && canSeePrice && canEditPrice && <PriceListPicker
                baseUnitId={row.baseUnitId} unitSetup={row.unitDraft?.setup} draft={row.specialPrices}
                onChange={specialPrices => updateRow(row.key, { specialPrices })} />}
            </details>)}
          </details>
          <details aria-label="Ảnh theo biến thể" hidden={generated.source !== value.attributes}>
            <summary>Ảnh theo biến thể</summary>
            {rows.map(row => <details key={row.key} hidden={row.excluded}
              onToggle={event => {
                if (event.currentTarget.open && !photoBusy) {
                  setPhotoRows(previous => previous.includes(row.key) ? previous : [...previous, row.key]);
                }
              }}>
              <summary>{row.values.join(' / ')}{row.imageIds?.length ? ' · ' + row.imageIds.length + ' ảnh' : ''}</summary>
              {photoRows.includes(row.key) && <ProductPhotoEditor label={'Ảnh ' + row.values.join(' / ')}
                onChange={ids => updateRow(row.key, { imageIds: ids })} onBusy={onPhotoBusy} />}
            </details>)}
          </details>
        </div>
      )}
    </>
  );
}
