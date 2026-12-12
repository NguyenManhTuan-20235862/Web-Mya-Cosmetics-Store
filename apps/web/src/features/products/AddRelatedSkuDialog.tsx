import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listProductAttributes, productAttributesKey } from '../attributes/attribute-catalog.js';
import { UnitSelect } from '../units/UnitSelect.js';
import { unitsKey } from '../units/unit-catalog.js';
import type { CatalogProduct, ProductCatalog, RelatedSkuCreated, RelatedSkuInput } from './product-catalog.js';
import { useProductDraftDismiss } from './use-product-draft-dismiss.js';
import './product-variants.css';

type Axis = { attributeId: string; sourceValue: string; newValue: string };
const emptyAxis = { attributeId: '', sourceValue: '', newValue: '' };
const number = new Intl.NumberFormat('vi-VN');

export function AddRelatedSkuDialog({ product, isGrouped, loadUnits, save, onSaved }: {
  product: CatalogProduct;
  isGrouped: boolean;
  loadUnits: ProductCatalog['units'];
  save: (id: string, input: RelatedSkuInput) => Promise<RelatedSkuCreated>;
  onSaved: (groupId: string) => void;
}) {
  const [open, setOpen] = useState(false);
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
        const nextAxes = input.values.map(({ attributeId }) => ({ ...emptyAxis, attributeId }));
        const nextPrice = String(input.salePriceVnd);
        setSku('');
        setBarcode('');
        setBaseUnitId(input.baseUnitId);
        setSalePrice(nextPrice);
        setAxes(nextAxes);
        setBaseline({ baseUnitId: input.baseUnitId, salePrice: nextPrice, groupName, axes: nextAxes });
        setLastSavedSku(input.sku.trim().toUpperCase());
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

  const dirty = Boolean(sku || barcode || confirmsSource) || baseUnitId !== baseline.baseUnitId
    || salePrice !== baseline.salePrice || groupName !== baseline.groupName
    || JSON.stringify(axes) !== JSON.stringify(baseline.axes);
  const { requestClose, confirmation, rememberFocus } = useProductDraftDismiss(dirty, add.isPending, () => setOpen(false));
  const saveDisabled = !baseUnitId || (!isGrouped && (!canConvert || !confirmsSource || !axes.length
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
      salePrice: String(product.salePrice ?? ''),
      groupName: product.name,
    };
    setSku('');
    setBarcode('');
    setAxes(defaults.axes);
    setConfirmsSource(false);
    setBaseUnitId(defaults.baseUnitId);
    setSalePrice(defaults.salePrice);
    setGroupName(defaults.groupName);
    setBaseline(defaults);
    setLastSavedSku('');
    add.reset();
  }

  function updateAxis(index: number, changes: Partial<Axis>) {
    setAxes(current => current.map((axis, position) => position === index ? { ...axis, ...changes } : axis));
    if (changes.attributeId !== undefined || changes.sourceValue !== undefined) setConfirmsSource(false);
  }
  function submit(keepAdding: boolean) {
    if (add.isPending || saveDisabled) return;
    const input: RelatedSkuInput = {
      sku, baseUnitId, salePriceVnd: Number(salePrice), ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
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
      <button type="button" className="button" onClick={show}>{isGrouped ? 'Thêm hàng cùng loại' : 'Chuyển thành hàng nhiều biến thể'}</button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content product-variants-dialog" onFocusCapture={rememberFocus}>
        <Dialog.Title>{isGrouped ? 'Thêm hàng cùng loại' : 'Chuyển thành hàng nhiều biến thể'}</Dialog.Title>
        <Dialog.Description className="sr-only">Nhập thông tin SKU mới và các giá trị thuộc tính.</Dialog.Description>
        <form onSubmit={event => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          submit(isGrouped && submitter instanceof HTMLButtonElement && submitter.value === 'continue');
        }} aria-busy={add.isPending}>
          <fieldset className="form-fields dialog-form" disabled={add.isPending}>
            {!isGrouped && <>
              {!canConvert ? <p role="alert">Hãy hoàn tất Đơn vị cơ bản và Giá bán trong thông tin hàng hóa trước khi chuyển đổi.</p> : <>
                <label className="field">Tên nhóm hàng<input required maxLength={200} value={groupName} onChange={event => setGroupName(event.target.value)} /></label>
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
                <label className="product-create-types"><input type="checkbox" checked={confirmsSource} onChange={event => setConfirmsSource(event.target.checked)} /> Xác nhận tổ hợp của SKU gốc</label>
              </>}
            </>}
            <label className="field">Mã SKU mới<input ref={skuInput} required maxLength={64} value={sku} onChange={event => setSku(event.target.value)} /></label>
            <label className="field">Mã vạch mới<input maxLength={64} value={barcode} onChange={event => setBarcode(event.target.value)} /></label>
            <UnitSelect loadUnits={loadUnits} value={baseUnitId} onChange={setBaseUnitId} canManage={false} />
            <label className="field">Giá bán (₫)<input required inputMode="numeric" pattern="[0-9]{1,12}" value={salePrice}
              onChange={event => setSalePrice(event.target.value)} /></label>
            {isGrouped && axes.map((axis, index) => <label className="field" key={axis.attributeId}>Giá trị {sourceAttributes.find(attribute => attribute.id === axis.attributeId)?.name}
              <input required maxLength={100} value={axis.newValue} onChange={event => updateAxis(index, { newValue: event.target.value })} />
            </label>)}
            <div className="actions">
              <button type="submit" className="button" disabled={saveDisabled}>{add.isPending ? 'Đang lưu…' : 'Lưu SKU mới'}</button>
              {isGrouped && <button type="submit" className="button secondary" value="continue" disabled={saveDisabled}>Lưu &amp; Thêm cùng loại</button>}
              <Dialog.Close asChild><button type="button" className="button secondary">Hủy</button></Dialog.Close>
            </div>
          </fieldset>
          {add.error && <p role="alert" className="status-error">{add.error.message}</p>}
        </form>
        {lastSavedSku && <p role="status">Đã lưu SKU {lastSavedSku}.</p>}
        {confirmation}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;

  function attributeName(id: string) { return attributes.find(attribute => attribute.id === id)?.name ?? ''; }
}
