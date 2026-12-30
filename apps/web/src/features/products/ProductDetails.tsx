import {ForecastCell,ForecastPreview} from './ProductForecast.js';
import { ProductPriceDialog } from './ProductPriceDialog.js';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoreMenu } from '../../app/MoreMenu.js';
import { AddRelatedSkuDialog } from './AddRelatedSkuDialog.js';
import { AssignBaseUnit } from './AssignBaseUnit.js';
import { ProductBusinessStatus } from './ProductBusinessStatus.js';
import { ProductGroupEdit } from './ProductGroupEdit.js';
import { ProductDeleteAction } from './ProductDeleteAction.js';
import { ProductEditDialog } from './ProductEditDialog.js';
import { RelatedSkus } from './RelatedSkus.js';
import { LedgerEntries } from './StockLedgerDialog.js';
import { StockBalanceCost } from './StockBalanceCost.js';
import { DirectSaleBadge, ProductUnitSummary } from './UnitSetupEditor.js';
import { ProductPhotoGallery } from './ProductPhotos.js';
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
  forecastAvailable?: boolean;
  catalog: ProductCatalog;
  canSeeLedger: boolean;
  trialGoodsActions: boolean;
  canSeeReceipts: boolean;
  canSeeSuppliers: boolean;
  canManageUnits: boolean;
  canWrite: boolean;
  canDelete: boolean;
  onProductDeleted: (sku:string)=>void;
  canCreate: boolean;
  canSeeSalePrice: boolean;
  canEditPrice: boolean;
  canPrint: boolean;
  isGrouped: boolean;
  canOpenRelated: (id: string) => boolean;
  onOpenRelated: (id: string) => void;
  canSeeInactive: boolean;
  onBusinessStatusSaved: (quantity: number, active: boolean) => void;
  onRelatedSaved: (groupId: string) => void;
  onCopyRequested: (source: ProductCopySource, trigger: HTMLButtonElement) => void;
  focusResults?: (() => void) | undefined;
};

export function ProductDetails({
  id, product, catalog, forecastAvailable = false, canSeeLedger, trialGoodsActions, canSeeReceipts, canSeeSuppliers, canManageUnits, canWrite, canCreate, canSeeSalePrice, canEditPrice, canPrint, isGrouped, onRelatedSaved, onCopyRequested, focusResults, canSeeInactive, onBusinessStatusSaved, canDelete, onProductDeleted, canOpenRelated, onOpenRelated,
}: ProductDetailsProps) {
  const [sharedSaved, setSharedSaved] = useState<number>();
  const [tab, setTab] = useState<DetailTab>('info');
  const [pricing, setPricing] = useState(false);
  const [priceSaved, setPriceSaved] = useState('');
  const loadRelated = isGrouped ? catalog.relatedSkus : undefined;
  const canCopy = canCreate && !isGrouped && product.active !== false && catalog.readCopy && catalog.saveCopy;
  const addRelated = canCreate && canEditPrice && (isGrouped || (canWrite && canSeeSalePrice)) && product.active !== false && catalog.addRelatedSku && (
    <AddRelatedSkuDialog product={product} isGrouped={isGrouped} canSeeSalePrice={canSeeSalePrice} loadUnits={catalog.units}
      save={catalog.addRelatedSku} onSaved={onRelatedSaved} />
  );
  const tabs = detailTabs.filter(item => (canSeeLedger || item.id !== 'ledger') && (loadRelated || item.id !== 'related'));
  const quantity = (value: number) => product.baseUnit ? number.format(value) + ' ' + product.baseUnit.name : number.format(value);
  const actual = quantity(product.onHand);
  const reserved = number.format(product.reserved ?? 0);
  const locations = product.locations?.join(', ') || product.location;
  const limits = product.minStock == null && product.maxStock == null ? undefined
    : product.maxStock == null ? 'Từ ' + number.format(product.minStock!)
    : product.minStock == null ? 'Đến ' + number.format(product.maxStock)
    : number.format(product.minStock) + ' - ' + number.format(product.maxStock);
  const canEditNow = canWrite && product.active !== false;
  const canChangeStatus = trialGoodsActions && canWrite && (product.active !== false || canSeeInactive);
  const canEditGroup = trialGoodsActions && isGrouped && canEditNow;
  const booked = product.bookedQuantity === undefined ? undefined : BigInt(product.bookedQuantity);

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
              {catalog.previewFacets ? <ProductThumbnail /> : <ProductPhotoGallery productId={product.id} name={product.name} />}
              <div>
                <h2>{product.name}{product.attributes?.map(attribute => <span key={attribute.id} className="work-badge" title={attribute.name}>
                  <span className="sr-only">{attribute.name}: </span>{attribute.value}</span>)}</h2>
                <p>Nhóm hàng: <strong>{product.category ?? 'Chưa có'}</strong></p>
                <div className="product-detail-badges">
                  {!catalog.previewFacets && product.baseUnit && <DirectSaleBadge productId={product.id} />}
                  {product.active === false && <span className="work-badge" data-tone="warning">Ngừng kinh doanh</span>}
                </div>
              </div>
            </header>
            <DetailFields items={[
              ['Mã hàng', product.sku],
              ...(product.barcode !== undefined ? [['Mã vạch', product.barcode] as const] : []),
              ['Tồn thực tế', actual],
              ...(!catalog.previewFacets ? [['Định mức tồn', limits] as const] : []),
              ...(canManageUnits || catalog.previewFacets ? [['Giá vốn', product.costPrice === undefined ? undefined : formatProductPrice(product.costPrice)] as const] : []),
              ...(canSeeSalePrice ? [['Giá bán', product.salePrice === undefined ? undefined : formatProductPrice(product.salePrice)] as const] : []),
              ...(!catalog.previewFacets ? [['Thương hiệu', product.brand] as const] : []),
              ['Vị trí', locations],
              ...(!catalog.previewFacets ? [['Trọng lượng', product.weightGrams == null ? undefined : number.format(product.weightGrams) + ' g'] as const] : []),
              ['Đơn vị cơ bản', product.baseUnit?.name ?? 'Chưa gán đơn vị'],
              ...(catalog.previewFacets ? [['Khách đặt', reserved] as const]
                : booked === undefined ? [] : [['Khách đặt', number.format(booked) + (product.baseUnit ? ' ' + product.baseUnit.name : '')] as const]),
              ...(canSeeSuppliers ? [['Nhà cung cấp', product.suppliers?.map(supplier => supplier.name).join(', ') || product.supplier] as const] : []),
            ]} />
            {!catalog.previewFacets && product.baseUnit && <ProductUnitSummary productId={product.id} canSeePrice={canSeeSalePrice} />}
            {canManageUnits && !product.baseUnit && catalog.assignBaseUnit && (
              <AssignBaseUnit product={product} loadUnits={catalog.units}
                assign={catalog.assignBaseUnit} onAssigned={focusResults} />
            )}
            {priceSaved && <p role="status">{priceSaved}</p>}
            {sharedSaved !== undefined && <p role="status">{sharedSaved ? 'Đã cập nhật ' + sharedSaved + ' SKU.' : 'Không có thay đổi mới.'}</p>}
            {pricing && <ProductPriceDialog target={{ productId: product.id, name: product.name }} close={() => setPricing(false)}
              saved={setPriceSaved} />}
            {!catalog.previewFacets && <div className="product-detail-foot">
              {trialGoodsActions && canDelete &&
                <ProductDeleteAction id={product.id} onDeleted={onProductDeleted} focusResults={focusResults} />}
              {canCopy && (
                <button type="button" className="button secondary product-quiet-action"
                  onClick={event => onCopyRequested({ kind: 'single', id: product.id }, event.currentTarget)}><ListToolbarIcon name="copy" /> Sao chép</button>
              )}
              {canEditNow && canEditPrice && canSeeSalePrice && product.baseUnit && <button type="button" className="button secondary product-quiet-action"
                onClick={() => setPricing(true)}><ListToolbarIcon name="tag" /> Thiết lập giá</button>}
              <span className="product-detail-foot-end">
                {canEditNow && catalog.update && (
                  <ProductEditDialog canEditPrice={canEditPrice} canSeeSalePrice={canSeeSalePrice} product={product} showInfo canSeeSuppliers={canSeeSuppliers} save={catalog.update} onRemoved={focusResults} />
                )}
                {addRelated}
                {(canEditGroup || canChangeStatus) && <MoreMenu label="Thao tác khác">
                  {canEditGroup && <ProductGroupEdit productId={product.id} onSaved={setSharedSaved} />}
                  {canChangeStatus && <ProductBusinessStatus scope="sku" id={product.id}
                    label={product.sku + ' · ' + product.name} active={product.active===false}
                    onSaved={onBusinessStatusSaved} focusResults={focusResults} />}
                </MoreMenu>}
              </span>
            </div>}
          </>
        )}
        {tab === 'notes' && (catalog.readNotes ? (
          <>
            <ProductNotes productId={product.id} load={catalog.readNotes} />
            {canEditNow && catalog.saveNotes && <div className="product-detail-foot"><span className="product-detail-foot-end">
              <ProductEditDialog product={product} notes={{ load: catalog.readNotes, save: catalog.saveNotes }} onRemoved={focusResults} />
            </span></div>}
          </>
        ) : <p>Chưa có mô tả hoặc ghi chú.</p>)}
        {forecastAvailable && tab === 'ledger' && <ForecastPreview catalog={catalog} productId={product.id} />}
        {tab === 'ledger' && <LedgerEntries canExport={trialGoodsActions} canSeeCost={canManageUnits} canPrint={canPrint} canSeeReceipts={canSeeReceipts} catalog={catalog} productId={product.id} sku={product.sku} />}
        {tab === 'related' && loadRelated && (
          <RelatedSkus canSeeSalePrice={canSeeSalePrice} key={product.id} productId={product.id} load={loadRelated} canOpen={canOpenRelated} onOpen={onOpenRelated} />
        )}
        {tab === 'stock' && (catalog.previewFacets ? <DetailFields items={[
          ['Tồn thực tế', actual],
          ['Khách đặt', reserved],
          ['Tồn khả dụng', quantity(product.onHand - (product.reserved ?? 0))],
          ['Vị trí', locations],
        ]} /> : <>
          <div className="table-scroll" role="region" aria-label="Tồn kho của hàng hóa" tabIndex={0}>
            <table className="work-table">
              <thead><tr>
                <th scope="col">Vị trí</th>
                <th scope="col" className="numeric">Tồn thực tế</th>
                {booked !== undefined && <th scope="col" className="numeric">Khách đặt</th>}
                {forecastAvailable && <th scope="col">Dự kiến hết hàng</th>}
                <th scope="col" className="numeric">Định mức tồn</th>
                {canManageUnits && <th scope="col" className="numeric">Giá vốn bình quân</th>}
                <th scope="col">Trạng thái tồn</th>
                <th scope="col">Trạng thái</th>
              </tr></thead>
              <tbody><tr>
                <td>{locations || 'Chưa có'}</td>
                <td className="numeric">{actual}</td>
                {booked !== undefined && <td className="numeric">{number.format(booked)}</td>}
                {forecastAvailable && <td className="product-forecast-cell"><ForecastCell catalog={catalog} productId={product.id} /></td>}
                <td className="numeric">{limits ?? 'Chưa có'}</td>
                {canManageUnits && <td className="numeric"><StockBalanceCost id={product.id} /></td>}
                <td>{stockStatus(product)}</td>
                <td><span className="work-badge" data-tone={product.active === false ? 'warning' : undefined}>{product.active === false ? 'Ngừng kinh doanh' : 'Đang kinh doanh'}</span></td>
              </tr></tbody>
            </table>
          </div>
          {forecastAvailable && <p className="dialog-description">Dự kiến hết hàng tính theo 30 ngày hoàn chỉnh gần nhất.</p>}
        </>)}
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

function DetailFields({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="product-detail-fields">
      {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd data-empty={!value || undefined}>{value || 'Chưa có'}</dd></div>)}
    </dl>
  );
}
