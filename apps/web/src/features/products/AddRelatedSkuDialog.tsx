import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { listProductAttributes, productAttributesKey } from '../attributes/attribute-catalog.js';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import type { CatalogProduct, ProductCatalog, RelatedSkuCreated, RelatedSkuInput } from './product-catalog.js';
import { PriceListPicker, type SpecialPrice } from './PriceListPicker.js';
import { UnitSetupEditor, type UnitDraft } from './UnitSetupEditor.js';
import { ProductPhotoEditor } from './ProductPhotos.js';
import { CategoryField } from './ProductInfoFields.js';
import { useProductDraftDismiss } from './use-product-draft-dismiss.js';
import './product-variants.css';

type Axis = { attributeId: string; sourceValue: string; newValue: string };
const emptyAxis = { attributeId: '', sourceValue: '', newValue: '' };
const number = new Intl.NumberFormat('vi-VN');

export function AddRelatedSkuDialog({ primary = false, product, isGrouped, canSeeSalePrice, loadUnits, save, onSaved }: {
  /** Nút chính, dùng ở chân nhóm hàng. */
  primary?: boolean;
  product: CatalogProduct;
  isGrouped: boolean;
  canSeeSalePrice: boolean;
  loadUnits: ProductCatalog['units'];
  save: (id: string, input: RelatedSkuInput) => Promise<RelatedSkuCreated>;
  onSaved: (groupId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [images, setImages] = useState<string[]>();
  const [unitDraft, setUnitDraft] = useState<UnitDraft>({});
  const [priceDraft, setPriceDraft] = useState<SpecialPrice[]>([]);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [photoDraft, setPhotoDraft] = useState(0);
  const [categoryId, setCategoryId] = useState(product.categoryId ?? '');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [baseUnitId, setBaseUnitId] = useState(product.baseUnit?.id ?? '');
  const [groupName, setGroupName] = useState(product.name);
  const [axes, setAxes] = useState<Axis[]>([]);
  const [confirmsSource, setConfirmsSource] = useState(false);
  const [baseline, setBaseline] = useState({ baseUnitId, salePrice, groupName, axes });
  const [lastSavedSku, setLastSavedSku] = useState('');
  const skuInput = useRef<HTMLInputElement>(null);
  const focusNextSku = useRef(false);
  const sourceAttributes = product.attributes ?? [];
  const canConvert = Boolean(product.baseUnit) && product.salePrice !== undefined;
  const attributesQuery = useQuery({
    queryKey: productAttributesKey,
    queryFn: listProductAttributes,
    enabled: open && !isGrouped && canConvert,
  });
  const attributes = attributesQuery.data ?? [];
  const cache = useQueryClient();
  const add = useMutation({
    mutationFn: ({ input }: { input: RelatedSkuInput; keepAdding: boolean }) => save(product.id, input),
    onSuccess: async (result, { input, keepAdding }) => {
      if (keepAdding) {
        setImages(undefined);
        setUnitDraft({});
        setPriceDraft([]);
        setPhotoDraft(value => value + 1);
        const nextAxes = input.values.map(({ attributeId }) => ({ ...emptyAxis, attributeId }));
        const nextPrice = String(input.salePriceVnd);
        setSku('');
        setBarcode('');
        setBaseUnitId(input.baseUnitId);
        setSalePrice(nextPrice);
        setAxes(nextAxes);
        setBaseline({ baseUnitId: input.baseUnitId, salePrice: nextPrice, groupName, axes: nextAxes });
        setLastSavedSku((result.sku ?? input.sku ?? '').trim().toUpperCase());
        focusNextSku.current = true;
      } else {
        setOpen(false);
      }
      onSaved(result.groupId);
      const refresh = Promise.all([
        cache.invalidateQueries({ queryKey: ['products'] }),
        cache.invalidateQueries({ queryKey: unitsKey }),
      ]);
      if (!keepAdding) await refresh;
    },
  });

  const dirty = Boolean(priceDraft.length || images?.length || unitDraft.setup || unitDraft.error) || categoryId !== (product.categoryId ?? '') || Boolean(sku || barcode || confirmsSource) || baseUnitId !== baseline.baseUnitId
    || salePrice !== baseline.salePrice || groupName !== baseline.groupName
    || JSON.stringify(axes) !== JSON.stringify(baseline.axes);
  const { requestClose, confirmation, rememberFocus } = useProductDraftDismiss(dirty, add.isPending || photosBusy, () => setOpen(false));
  const saveDisabled = Boolean(unitDraft.error) || photosBusy || !categoryId || !baseUnitId || (!isGrouped && (!canConvert || !confirmsSource || !axes.length
    || axes.some(axis => !axis.attributeId || !axis.sourceValue.trim() || !axis.newValue.trim())));

  useEffect(() => {
    if (!add.isPending && focusNextSku.current) {
      focusNextSku.current = false;
      skuInput.current?.focus();
    }
  }, [add.isPending]);

  function show() {
    const defaults = {
      axes: isGrouped ? sourceAttributes.map(({ id }) => ({ ...emptyAxis, attributeId: id })) : [emptyAxis],
      baseUnitId: product.baseUnit?.id ?? '',
      salePrice: canSeeSalePrice ? String(product.salePrice ?? '') : '',
      groupName: product.name,
    };
    setSku('');
    setBarcode('');
    setAxes(defaults.axes);
    setConfirmsSource(false);
    setCategoryId(product.categoryId ?? '');
    setBaseUnitId(defaults.baseUnitId);
    setSalePrice(defaults.salePrice);
    setGroupName(defaults.groupName);
    setBaseline(defaults);
    setLastSavedSku('');
    setImages(undefined);
    setUnitDraft({});
    setPriceDraft([]);
    setPhotoDraft(value => value + 1);
    add.reset();
  }

  function updateAxis(index: number, changes: Partial<Axis>) {
    setAxes(current => current.map((axis, position) => position === index ? { ...axis, ...changes } : axis));
    if (changes.attributeId !== undefined || changes.sourceValue !== undefined) setConfirmsSource(false);
  }
  function submit(keepAdding: boolean) {
    if (add.isPending || saveDisabled) return;
    const input: RelatedSkuInput = {
      sku, baseUnitId, categoryId, ...(images?.length ? { imageIds: images } : {}), ...(unitDraft.setup ? { unitSetup: unitDraft.setup } : {}), ...(canSeeSalePrice && priceDraft.length ? { specialPrices: priceDraft } : {}), salePriceVnd: Number(salePrice), ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
      values: axes.map(({ attributeId, newValue }) => ({ attributeId, value: newValue })),
      ...(!isGrouped ? { conversion: {
        groupName: groupName.trim(),
        sourceValues: axes.map(axis => ({ attributeId: axis.attributeId, value: axis.sourceValue })),
        confirmsSource: true as const,
      } } : {}),
    };
    add.mutate({ input, keepAdding });
  }

  return <Dialog.Root open={open} onOpenChange={next => {
    if (next) setOpen(true);
    else requestClose();
  }}>
    <Dialog.Trigger asChild>
      <button type="button" className={primary ? 'button' : 'button secondary'} onClick={show}><ListToolbarIcon name="plus" /> {isGrouped ? 'Thêm hàng hóa cùng loại' : 'Chuyển thành hàng nhiều biến thể'}</button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content dialog-wide" onFocusCapture={rememberFocus}>
        <Dialog.Title>{isGrouped ? 'Thêm hàng hóa cùng loại' : 'Chuyển thành hàng nhiều biến thể'}</Dialog.Title>
        <Dialog.Description className="sr-only">Nhập thông tin SKU mới và các giá trị thuộc tính.</Dialog.Description>
        {lastSavedSku && <p role="status">Đã lưu SKU {lastSavedSku}.</p>}
        <form onSubmit={event => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          submit(isGrouped && submitter instanceof HTMLButtonElement && submitter.value === 'continue');
        }} aria-busy={add.isPending}>
          <fieldset className="form-fields dialog-form product-form" disabled={add.isPending || photosBusy}>
            {!isGrouped && <>
              {!canConvert ? <p role="alert">Hãy hoàn tất Đơn vị cơ bản và Giá bán trong thông tin hàng hóa trước khi chuyển đổi.</p> : <>
                <label className="field work-wide">Tên nhóm hàng<input required maxLength={200} value={groupName} onChange={event => setGroupName(event.target.value)} /></label>
                <fieldset className="product-variants-fields">
                  <legend>Giá trị hàng hóa gốc</legend>
                  <p>SKU gốc <strong>{product.sku}</strong> · Tồn hiện tại {number.format(product.onHand)} {product.baseUnit?.name}</p>
                  <p>Toàn bộ tồn hiện tại sẽ thuộc tổ hợp của SKU gốc. SKU mới bắt đầu với tồn 0.</p>
                  {attributesQuery.isPending && <p role="status">Đang tải thuộc tính…</p>}
                  {attributesQuery.isError && <p role="alert">Không tải được thuộc tính. <button type="button" className="button secondary"
                    onClick={() => { void attributesQuery.refetch(); }}>Thử lại</button></p>}
                  {attributesQuery.isSuccess && !attributes.length && <p>Danh mục thuộc tính trống. Hãy nhờ quản trị viên tạo thuộc tính trong Thiết lập.</p>}
                  {axes.map((axis, index) => <div className="product-variant-attribute" key={index}>
                    <label className="field">Thuộc tính {index + 1}
                      <select required disabled={!attributes.length} value={axis.attributeId}
                        onChange={event => updateAxis(index, { ...emptyAxis, attributeId: event.target.value })}>
                        <option value="">Chọn thuộc tính</option>
                        {attributes.map(attribute => <option key={attribute.id} value={attribute.id}
                          disabled={axes.some((item, i) => i !== index && item.attributeId === attribute.id)}>{attribute.name}</option>)}
                      </select>
                    </label>
                    {axis.attributeId && <>
                      <label className="field">Giá trị SKU gốc {attributeName(axis.attributeId)}<input required maxLength={100} value={axis.sourceValue}
                        onChange={event => updateAxis(index, { sourceValue: event.target.value })} /></label>
                      <label className="field">Giá trị SKU mới {attributeName(axis.attributeId)}<input required maxLength={100} value={axis.newValue}
                        onChange={event => updateAxis(index, { newValue: event.target.value })} /></label>
                    </>}
                    {axes.length > 1 && <button type="button" className="button secondary" onClick={() => {
                      setAxes(old => old.filter((_, i) => i !== index));
                      setConfirmsSource(false);
                    }}>Bỏ thuộc tính</button>}
                  </div>)}
                  {axes.length < attributes.length && <button type="button" className="button secondary" onClick={() => {
                    setAxes(old => [...old, emptyAxis]);
                    setConfirmsSource(false);
                  }}>Thêm thuộc tính</button>}
                </fieldset>
                <label className="work-choice"><input type="checkbox" checked={confirmsSource} onChange={event => setConfirmsSource(event.target.checked)} /> Xác nhận tổ hợp của SKU gốc</label>
              </>}
            </>}
            <label className="field">Mã SKU mới<input ref={skuInput} placeholder="Tự cấp nếu để trống" maxLength={64} value={sku} onChange={event => setSku(event.target.value)} /></label>
            <label className="field">Mã vạch mới<input maxLength={64} value={barcode} onChange={event => setBarcode(event.target.value)} /></label>
            {isGrouped && axes.map((axis, index) => <label className="field" key={axis.attributeId}>Giá trị {sourceAttributes.find(attribute => attribute.id === axis.attributeId)?.name}
              <input required maxLength={100} value={axis.newValue} onChange={event => updateAxis(index, { newValue: event.target.value })} />
            </label>)}
            <CategoryField value={categoryId} onChange={setCategoryId} />
            <UnitSelect loadUnits={loadUnits} value={baseUnitId} onChange={id => { setBaseUnitId(id); setUnitDraft({}); setPriceDraft([]); }} canManage={false} />
            <label className="field">Giá bán (₫)<MoneyInput required maxDigits={12} value={salePrice}
              onValueChange={setSalePrice} /></label>
            <UnitSetupEditor key={photoDraft + ':' + baseUnitId} baseUnitId={baseUnitId} basePrice={salePrice}
              canSeePrice={canSeeSalePrice} canEditPrice={canSeeSalePrice} onChange={setUnitDraft} />
            {canSeeSalePrice && <PriceListPicker baseUnitId={baseUnitId} unitSetup={unitDraft.setup}
              draft={priceDraft} onChange={setPriceDraft} />}
            <ProductPhotoEditor key={photoDraft} onChange={setImages} onBusy={setPhotosBusy} />
            <div className="dialog-foot">
              {add.error && <p role="alert" className="status-error">{add.error.message}</p>}
              <Dialog.Close asChild><button type="button" className="button secondary">Bỏ qua</button></Dialog.Close>
              <button type="submit" className="button" disabled={saveDisabled}>{add.isPending ? 'Đang lưu…' : 'Lưu SKU mới'}</button>
              {isGrouped && <button type="submit" className="button secondary" value="continue" disabled={saveDisabled}>Lưu &amp; Thêm cùng loại</button>}
            </div>
          </fieldset>
        </form>
        {confirmation}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;

  function attributeName(id: string) { return attributes.find(attribute => attribute.id === id)?.name ?? ''; }
}
