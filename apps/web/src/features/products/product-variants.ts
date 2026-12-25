import type { components } from '@mya/api-client';
import type { SpecialPrice } from './PriceListPicker.js';
import type { UnitDraft } from './UnitSetupEditor.js';

export type ProductGroupInput = components['schemas']['ProductGroupInput'];
export type VariantAttributeDraft = {
  attributeId: string;
  /** Các giá trị đã thêm, mỗi dòng một giá trị. */
  rawValues: string;
  /** Chữ đang gõ, chưa nhấn Enter. */
  typing?: string;
};
export type VariantRowDraft = {
  key: string;
  values: string[];
  sku: string;
  barcode: string;
  salePrice: string;
  baseUnitId: string;
  excluded: boolean;
  imageIds?: string[] | undefined;
  unitDraft?: UnitDraft | undefined;
  specialPrices?: SpecialPrice[] | undefined;
};

type VariantAttribute = ProductGroupInput['attributes'][number];
type ValidationError = { error: string };

const maxCandidates = 100;
const maxPriceVnd = 999_999_999_999;
const control = /[\p{Cc}\p{Cs}]/u;

function normalize(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

const canonicalValue = (value: string) => value.toLowerCase().normalize('NFC');
export const sameVariantValue = (a: string, b: string) => canonicalValue(normalize(a)) === canonicalValue(normalize(b));
export const variantValues = (rawValues: string) => rawValues.split(/\r?\n/u).map(normalize).filter(Boolean);

/** Thêm một hoặc nhiều giá trị (mỗi dòng một giá trị). Giá trị trùng hoặc sai được bỏ qua và nêu trong `error`. */
export function addVariantValues(rawValues: string, text: string): { rawValues: string; error: string } {
  const values = variantValues(rawValues);
  const repeated: string[] = [];
  let invalid = false;
  for (const value of variantValues(text)) {
    if (value.length > 100 || control.test(value)) invalid = true;
    else if (values.some(added => sameVariantValue(added, value))) repeated.push(value);
    else values.push(value);
  }
  const error = repeated.length ? 'Đã có giá trị ' + repeated.join(', ') + '.'
    : invalid ? 'Mỗi giá trị tối đa 100 ký tự và không chứa ký tự lạ.' : '';
  return { rawValues: values.join('\n'), error };
}

type KeyPairs = [attributeId: string, value: string][];
const within = (part: KeyPairs, whole: KeyPairs) =>
  part.every(([id, value]) => whole.some(([otherId, other]) => otherId === id && other === value));

/**
 * Thêm hoặc bỏ thuộc tính làm đổi khóa của mọi dòng. Dòng mới lấy lại dữ liệu từ dòng cũ có cùng giá trị;
 * mã SKU và mã vạch phải duy nhất nên chỉ dòng đầu tiên nhận.
 */
function inheritRow(key: string, previousRows: VariantRowDraft[], given: Set<string>) {
  const pairs = JSON.parse(key) as KeyPairs;
  const related = previousRows.filter(row => {
    const old = JSON.parse(row.key) as KeyPairs;
    return old.length !== pairs.length && (within(old, pairs) || within(pairs, old));
  });
  const source = related.find(row => !row.excluded) ?? related[0];
  if (!source) return undefined;
  const first = !given.has(source.key);
  given.add(source.key);
  return {
    sku: first ? source.sku : '', barcode: first ? source.barcode : '',
    salePrice: source.salePrice, baseUnitId: source.baseUnitId, excluded: source.excluded,
  };
}

export function generateVariants(
  drafts: VariantAttributeDraft[],
  baseUnitId: string,
  previousRows: VariantRowDraft[],
): { attributes: VariantAttribute[]; rows: VariantRowDraft[] } | ValidationError {
  if (!drafts.length) return { error: 'Chọn ít nhất một thuộc tính.' };

  const attributes: VariantAttribute[] = [];
  let candidateCount = 1;
  for (const [index, { attributeId, rawValues }] of drafts.entries()) {
    const field = 'Thuộc tính ' + (index + 1);
    if (!attributeId || attributes.some(attribute => attribute.attributeId === attributeId)) {
      return { error: field + ' cần chọn một tên thuộc tính khác với các dòng còn lại.' };
    }

    const values = variantValues(rawValues);
    if (!values.length || values.some(value => value.length > 100 || control.test(value))) {
      return { error: field + ' cần ít nhất một giá trị hợp lệ, tối đa 100 ký tự mỗi giá trị.' };
    }
    if (new Set(values.map(canonicalValue)).size !== values.length) {
      return { error: field + ' có giá trị trùng.' };
    }
    candidateCount *= values.length;
    if (candidateCount > maxCandidates) {
      return { error: 'Chỉ có thể sinh tối đa 100 tổ hợp. Hãy giảm số giá trị thuộc tính.' };
    }

    attributes.push({ attributeId, values });
  }

  const oldRows = new Map(previousRows.map(row => [row.key, row]));
  const given = new Set<string>();
  const keyOrder = attributes.map(({ attributeId }, index) => ({ attributeId, index }))
    .sort((a, b) => a.attributeId.localeCompare(b.attributeId));
  const combinations = attributes.reduce<string[][]>((groups, { values }) =>
    groups.flatMap(group => values.map(value => [...group, value])), [[]]);
  const rows = combinations.map(values => {
    const key = JSON.stringify(keyOrder.map(({ attributeId, index }) => [attributeId, canonicalValue(values[index]!)]));
    const existing = oldRows.get(key);
    return existing
      ? { ...existing, values }
      : { key, values, sku: '', barcode: '', salePrice: '0', baseUnitId, excluded: false, ...inheritRow(key, previousRows, given) };
  });

  return { attributes, rows };
}

export function buildProductGroup(
  rawName: string,
  attributes: VariantAttribute[],
  rows: VariantRowDraft[],
): Omit<ProductGroupInput, 'categoryId'> | ValidationError {
  const name = normalize(rawName);
  if (!name || name.length > 200 || control.test(name)) {
    return { error: 'Nhập tên hàng hợp lệ, tối đa 200 ký tự.' };
  }

  const variants: ProductGroupInput['variants'] = [];
  const skus = new Set<string>();
  const barcodes = new Set<string>();
  for (const row of rows) {
    if (row.excluded) continue;
    if (row.unitDraft?.error) return { error: row.values.join(' / ') + ': ' + row.unitDraft.error };

    const suffix = row.values.join(' / ');
    const label = 'Biến thể ' + suffix + '. ';
    const sku = row.sku.trim().toUpperCase();
    const barcode = row.barcode.trim();
    const salePrice = row.salePrice.trim();
    const salePriceVnd = Number(salePrice);
    if ((name + ' — ' + suffix).length > 200) {
      return { error: label + 'Tên hàng ghép với giá trị thuộc tính vượt 200 ký tự.' };
    }
    if (sku && !/^[A-Z0-9][A-Z0-9._-]{0,63}$/u.test(sku)) {
      return { error: label + 'Mã SKU phải bắt đầu bằng chữ hoặc số và chỉ gồm chữ cái A–Z, số, dấu chấm, gạch dưới hoặc gạch nối (tối đa 64 ký tự).' };
    }
    if (sku && skus.has(sku)) {
      return { error: label + 'Mã SKU bị trùng.' };
    }
    if (barcode.length > 64 || control.test(barcode)) {
      return { error: label + 'Mã vạch chỉ được chứa ký tự hiển thị, tối đa 64 ký tự.' };
    }
    if (barcode && barcodes.has(barcode)) {
      return { error: label + 'Mã vạch bị trùng.' };
    }
    if (!/^\d+$/u.test(salePrice) || salePriceVnd > maxPriceVnd) {
      return { error: label + 'Giá bán phải là số nguyên từ 0 đến 999.999.999.999 ₫.' };
    }
    if (!row.baseUnitId) {
      return { error: label + 'Chọn đơn vị cơ bản.' };
    }

    if (sku) skus.add(sku);
    if (barcode) barcodes.add(barcode);
    variants.push({ values: row.values, sku, baseUnitId: row.baseUnitId, salePriceVnd, ...(barcode ? { barcode } : {}), ...(row.imageIds?.length ? { imageIds: row.imageIds } : {}), ...(row.unitDraft?.setup ? { unitSetup: row.unitDraft.setup } : {}),
      ...(row.specialPrices?.length ? { specialPrices: row.specialPrices } : {}) });
  }

  return variants.length ? { name, attributes, variants } : { error: 'Chọn ít nhất một biến thể để lưu.' };
}
