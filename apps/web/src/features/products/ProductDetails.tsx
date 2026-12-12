import { useState, type KeyboardEvent } from 'react';
import { AddRelatedSkuDialog } from './AddRelatedSkuDialog.js';
import { AssignBaseUnit } from './AssignBaseUnit.js';
import { ProductEditDialog } from './ProductEditDialog.js';
import { RelatedSkus } from './RelatedSkus.js';
import { LedgerEntries } from './StockLedgerDialog.js';
import { ProductNotes } from './ProductNotes.js';
import { formatProductPrice, type CatalogProduct, type ProductCatalog, type ProductCopySource } from './product-catalog.js';

const number = new Intl.NumberFormat('vi-VN');

export function ProductThumbnail() {
  return (
    <span className="product-thumbnail" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <rect x="4" y="5" width="24" height="22" rx="4" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.5" fill="currentColor" />
        <path d="M5 22l6-5 4 4 6-7 6 7v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="currentColor" />
      </svg>
    </span>
  );
}

const detailTabs = [
  { id: 'info', label: 'Thông tin' },
  { id: 'notes', label: 'Mô tả, ghi chú' },
  { id: 'ledger', label: 'Thẻ kho' },
  { id: 'stock', label: 'Tồn kho' },
  { id: 'related', label: 'Hàng hóa cùng loại' },
] as const;
type DetailTab = (typeof detailTabs)[number]['id'];

type ProductDetailsProps = {
  id: string;
  product: CatalogProduct;
  catalog: ProductCatalog;
  canSeeLedger: boolean;
  canManageUnits: boolean;
  canWrite: boolean;
  isGrouped: boolean;
  onRelatedSaved: (groupId: string) => void;
  onCopyRequested: (source: ProductCopySource, trigger: HTMLButtonElement) => void;
  focusResults?: (() => void) | undefined;
};

export function ProductDetails({
  id, product, catalog, canSeeLedger, canManageUnits, canWrite, isGrouped, onRelatedSaved, onCopyRequested, focusResults,
}: ProductDetailsProps) {
  const [tab, setTab] = useState<DetailTab>('info');
  const loadRelated = isGrouped ? catalog.relatedSkus : undefined;
  const canCopy = canWrite && !isGrouped && product.active !== false && catalog.readCopy && catalog.saveCopy;
  const addRelated = canWrite && product.active !== false && catalog.addRelatedSku && (
    <AddRelatedSkuDialog product={product} isGrouped={isGrouped} loadUnits={catalog.units}
      save={catalog.addRelatedSku} onSaved={onRelatedSaved} />
  );
  const tabs = detailTabs.filter(item => (canSeeLedger || item.id !== 'ledger') && (loadRelated || item.id !== 'related'));
  const quantity = (value: number) => product.baseUnit ? number.format(value) + ' ' + product.baseUnit.name : number.format(value);
  const actual = quantity(product.onHand);
  const reserved = number.format(product.reserved ?? 0);

  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex(item => item.id === tab);
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setTab(tabs[next]!.id);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <section className="product-detail-content" id={id} aria-label={`Chi tiết ${product.sku}`}>
      <div className="product-detail-tabs" role="tablist" aria-label="Thông tin hàng hóa" onKeyDown={navigateTabs}>
        {tabs.map(({ id: tabId, label }) => (
          <button key={tabId} type="button" role="tab" id={`${id}-${tabId}`} aria-selected={tab === tabId}
            aria-controls={`${id}-panel`} tabIndex={tab === tabId ? 0 : -1} onClick={() => setTab(tabId)}>
            {label}
          </button>
        ))}
      </div>
      <div className="product-detail-body" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} tabIndex={0}>
        {tab === 'info' && (
          <>
            <header className="product-detail-heading">
              <ProductThumbnail />
              <div>
                <h2>{product.name}</h2>
                <p>Nhóm hàng <strong>{product.category ?? '—'}</strong></p>
              </div>
              {canWrite && product.active !== false && catalog.update && (
                <ProductEditDialog product={product} save={catalog.update} onRemoved={focusResults} />
              )}
            </header>
            <DetailFields items={[
              ['Mã hàng', product.sku],
              ...(product.barcode !== undefined ? [['Mã vạch', product.barcode ?? '—'] as const] : []),
              ['Loại hàng', product.productType ?? '—'],
              ['Tồn thực tế', actual],
              ['Đơn vị cơ bản', product.baseUnit?.name ?? 'Chưa gán đơn vị'],
              ['Vị trí', product.location ?? '—'],
              ['Giá vốn', formatProductPrice(product.costPrice)],
              ['Giá bán', formatProductPrice(product.salePrice)],
              ['Khách đặt', reserved],
            ]} />
            {!!product.attributes?.length && (
              <div className="product-detail-supplier">
                <h3>Thuộc tính</h3>
                <DetailFields items={product.attributes.map(attribute => [attribute.name, attribute.value])} />
              </div>
            )}
            {canManageUnits && !product.baseUnit && catalog.assignBaseUnit && (
              <AssignBaseUnit product={product} loadUnits={catalog.units}
                assign={catalog.assignBaseUnit} onAssigned={focusResults} />
            )}
            {!isGrouped && (addRelated || canCopy) && (
              <div className="actions">
                {canCopy && (
                  <button type="button" className="button secondary"
                    onClick={event => onCopyRequested({ kind: 'single', id: product.id }, event.currentTarget)}>Sao chép</button>
                )}
                {addRelated}
              </div>
            )}
            <div className="product-detail-supplier">
              <h3>Nhà cung cấp</h3>
              <p>{product.supplier ?? 'Chưa có nhà cung cấp.'}</p>
            </div>
          </>
        )}
        {tab === 'notes' && (catalog.readNotes ? (
          <>
            <ProductNotes productId={product.id} load={catalog.readNotes} />
            {canWrite && product.active !== false && catalog.saveNotes && (
              <ProductEditDialog product={product} notes={{ load: catalog.readNotes, save: catalog.saveNotes }} onRemoved={focusResults} />
            )}
          </>
        ) : <p>Chưa có mô tả hoặc ghi chú.</p>)}
        {tab === 'ledger' && <LedgerEntries catalog={catalog} productId={product.id} />}
        {tab === 'related' && loadRelated && (
          <>
            {addRelated}
            <RelatedSkus key={product.id} productId={product.id} load={loadRelated} />
          </>
        )}
        {tab === 'stock' && <DetailFields items={catalog.previewFacets ? [
          ['Tồn thực tế', actual],
          ['Khách đặt', reserved],
          ['Tồn khả dụng', quantity(product.onHand - (product.reserved ?? 0))],
          ['Vị trí', product.location ?? '—'],
        ] : [
          ['Tồn thực tế', actual],
          ['Đơn vị cơ bản', product.baseUnit?.name ?? 'Chưa gán đơn vị'],
          ['Định mức tồn ít nhất', product.minStock === undefined ? '—' : number.format(product.minStock)],
          ['Định mức tồn nhiều nhất', product.maxStock === undefined ? '—' : number.format(product.maxStock)],
          ['Trạng thái tồn kho', stockStatus(product)],
          ['Vị trí', product.location ?? '—'],
        ]} />}
      </div>
    </section>
  );
}

function stockStatus(product: CatalogProduct) {
  if (product.onHand <= 0) return 'Hết hàng';
  if (product.minStock !== undefined && product.onHand <= product.minStock) return 'Dưới định mức';
  if (product.maxStock !== undefined && product.onHand > product.maxStock) return 'Vượt định mức';
  if (product.minStock === undefined || product.maxStock === undefined) return 'Chưa có định mức';
  return 'Trong định mức';
}

function DetailFields({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="product-detail-fields">
      {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}
