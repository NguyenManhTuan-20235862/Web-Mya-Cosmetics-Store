import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Products } from './Products.js';
import type { CatalogProduct, ProductCatalog, ProductFacet } from './product-catalog.js';

const creationDates = ['2026-11-21', '2026-11-20', '2026-11-19'] as const;
const suppliers = ['Mya Beauty Supply', 'Lotus Distribution'] as const;
const locations = ['Kệ A', 'Kệ B', 'Kệ C'] as const;
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'UTC' });
const nameOptions = (names: readonly string[]) => names.map(value => ({ value, label: value }));
const previewFacets: ProductFacet[] = [
  { key: 'category', label: 'Nhóm hàng', allLabel: 'Tất cả nhóm', options: nameOptions(['Chăm sóc da', 'Chống nắng', 'Trang điểm', 'Phụ kiện']) },
  { key: 'expectedOut', label: 'Dự kiến hết hàng', allLabel: 'Toàn thời gian', options: [
    { value: 'week', label: 'Trong 7 ngày' }, { value: 'month', label: 'Trong 30 ngày' },
  ] },
  { key: 'createdOn', label: 'Thời gian tạo', allLabel: 'Toàn thời gian',
    options: creationDates.map(value => ({ value, label: date.format(new Date(value)) })) },
  { key: 'supplier', label: 'Nhà cung cấp', allLabel: 'Tất cả nhà cung cấp', options: nameOptions(suppliers) },
  { key: 'location', label: 'Vị trí', allLabel: 'Tất cả vị trí', options: nameOptions(locations) },
  { key: 'productType', label: 'Loại hàng', allLabel: 'Tất cả loại hàng', options: nameOptions(['Mỹ phẩm', 'Phụ kiện']) },
];
const sampleUnit = { id: 'b0b834c5-ff6c-4681-8a3b-fd037f65d371', name: 'Món' };

const samples: Omit<CatalogProduct, 'baseUnit'>[] = [
  { id: '1', sku: 'MYA-001', name: 'Sữa rửa mặt dịu nhẹ 150 ml', category: 'Chăm sóc da', salePrice: 189000, costPrice: 104000, onHand: 48 },
  { id: '2', sku: 'MYA-002', name: 'Kem chống nắng Daily SPF50+ 50 ml', category: 'Chống nắng', salePrice: 315000, costPrice: 182000, onHand: 32 },
  { id: '3', sku: 'MYA-003', name: 'Son dưỡng có màu M03', category: 'Trang điểm', salePrice: 140000, costPrice: 76000, onHand: 74 },
  { id: '4', sku: 'MYA-004', name: 'Tinh chất phục hồi B5 30 ml', category: 'Chăm sóc da', salePrice: 325000, costPrice: 198000, onHand: 15 },
  { id: '5', sku: 'MYA-005', name: 'Nước tẩy trang dịu nhẹ 400 ml', category: 'Chăm sóc da', salePrice: 225000, costPrice: 131000, onHand: 0 },
  { id: '6', sku: 'MYA-006', name: 'Kem dưỡng ẩm Ceramide 50 g', category: 'Chăm sóc da', salePrice: 290000, costPrice: 167000, onHand: 26 },
  { id: '7', sku: 'MYA-007', name: 'Phấn phủ kiềm dầu 8 g', category: 'Trang điểm', salePrice: 259000, costPrice: 141000, onHand: 12 },
  { id: '8', sku: 'MYA-008', name: 'Chì kẻ mày nâu tự nhiên', category: 'Trang điểm', salePrice: 95000, costPrice: 47000, onHand: 63 },
  { id: '9', sku: 'MYA-009', name: 'Mascara cong mi màu đen', category: 'Trang điểm', salePrice: 219000, costPrice: 125000, onHand: 0 },
  { id: '10', sku: 'MYA-010', name: 'Mặt nạ làm dịu 25 ml', category: 'Chăm sóc da', salePrice: 39000, costPrice: 19000, onHand: 122 },
  { id: '11', sku: 'MYA-011', name: 'Bấm mi tay cầm dáng cong', category: 'Phụ kiện', salePrice: 85000, costPrice: 42000, onHand: 24 },
  { id: '12', sku: 'MYA-012', name: 'Mút tán nền giọt nước', category: 'Phụ kiện', salePrice: 49000, costPrice: 21000, onHand: 0 },
  { id: '13', sku: 'MYA-013', name: 'Kem chống nắng nâng tông 40 ml', category: 'Chống nắng', salePrice: 285000, costPrice: 156000, onHand: 18 },
  { id: '14', sku: 'MYA-014', name: 'Cọ tán má đầu tròn', category: 'Phụ kiện', salePrice: 120000, costPrice: 64000, onHand: 8 },
  { id: '15', sku: 'MYA-015', name: 'Nước cân bằng rau má 200 ml', category: 'Chăm sóc da', salePrice: 179000, costPrice: 98000, onHand: 17 },
  { id: '16', sku: 'MYA-016', name: 'Gel rửa mặt trà xanh 120 ml', category: 'Chăm sóc da', salePrice: 139000, costPrice: 74000, onHand: 38 },
  { id: '17', sku: 'MYA-017', name: 'Kem chống nắng dạng thỏi SPF50', category: 'Chống nắng', salePrice: 289000, costPrice: 165000, onHand: 15 },
  { id: '18', sku: 'MYA-018', name: 'Má hồng kem màu đào', category: 'Trang điểm', salePrice: 172000, costPrice: 94000, onHand: 21 },
  { id: '19', sku: 'MYA-019', name: 'Kem tay bơ hạt mỡ 30 ml', category: 'Chăm sóc da', salePrice: 85000, costPrice: 45000, onHand: 42 },
  { id: '20', sku: 'MYA-020', name: 'Son tint màu đỏ gạch', category: 'Trang điểm', salePrice: 159000, costPrice: 86000, onHand: 19 },
  { id: '21', sku: 'MYA-021', name: 'Cọ trang điểm đầu vát', category: 'Phụ kiện', salePrice: 99000, costPrice: 52000, onHand: 11 },
  { id: '22', sku: 'MYA-022', name: 'Kem mắt dưỡng ẩm 15 ml', category: 'Chăm sóc da', salePrice: 219000, costPrice: 127000, onHand: 6 },
  { id: '23', sku: 'MYA-023', name: 'Phấn mắt tông nâu 4 ô', category: 'Trang điểm', salePrice: 205000, costPrice: 118000, onHand: 12 },
  { id: '24', sku: 'MYA-024', name: 'Xịt chống nắng toàn thân 150 ml', category: 'Chống nắng', salePrice: 249000, costPrice: 146000, onHand: 23 },
  { id: '25', sku: 'MYA-025', name: 'Băng đô rửa mặt vải bông', category: 'Phụ kiện', salePrice: 45000, costPrice: 22000, onHand: 54 },
  { id: '26', sku: 'MYA-026', name: 'Serum niacinamide 30 ml', category: 'Chăm sóc da', salePrice: 249000, costPrice: 142000, onHand: 25 },
  { id: '27', sku: 'MYA-027', name: 'Kem che khuyết điểm màu sáng', category: 'Trang điểm', salePrice: 189000, costPrice: 103000, onHand: 0 },
  { id: '28', sku: 'MYA-028', name: 'Dầu tẩy trang dịu nhẹ 150 ml', category: 'Chăm sóc da', salePrice: 199000, costPrice: 114000, onHand: 28 },
  { id: '29', sku: 'MYA-029', name: 'Kem chống nắng dành cho da dầu 50 ml', category: 'Chống nắng', salePrice: 275000, costPrice: 151000, onHand: 14 },
  { id: '30', sku: 'MYA-030', name: 'Bông tẩy trang cotton 100 miếng', category: 'Phụ kiện', salePrice: 56000, costPrice: 29000, onHand: 63 },
  { id: '31', sku: 'MYA-031', name: 'Son kem lì màu hồng đất', category: 'Trang điểm', salePrice: 175000, costPrice: 93000, onHand: 9 },
];

function createPreviewCatalog(): ProductCatalog {
  const products = samples.map<CatalogProduct>((product, index) => ({
    ...product,
    baseUnit: sampleUnit,
    createdOn: creationDates[Math.min(Math.floor(index / 5), creationDates.length - 1)] ?? creationDates[0],
    supplier: index % 2 === 0 ? suppliers[0] : suppliers[1],
    location: locations[index % locations.length] ?? locations[0],
    productType: product.category === 'Phụ kiện' ? 'Phụ kiện' : 'Mỹ phẩm',
    ...(product.onHand > 0 && product.onHand <= 24 ? { expectedOut: product.onHand <= 12 ? 'week' : 'month' } : {}),
    reserved: product.onHand > 0 && index < 8 ? index % 4 : 0,
  }));
  return {
    previewFacets,
    async units() { return [{ ...sampleUnit, skuCount: products.length }]; },
    async list(query, unitStatus) {
      if (unitStatus === 'unassigned') return [];
      const keyword = query.trim().toLocaleLowerCase('vi');
      return products.filter(product =>
        `${product.sku} ${product.name}`.toLocaleLowerCase('vi').includes(keyword));
    },
    async create(input) {
      const sku = input.sku.trim().toUpperCase();
      const name = input.name.trim();
      if (!sku || !name || input.baseUnitId !== sampleUnit.id) throw new Error('Nhập mã SKU, tên hàng và chọn đơn vị tính.');
      if (products.some(product => product.sku.toUpperCase() === sku)) {
        throw new Error('Mã SKU đã được sử dụng.');
      }
      const product = { id: crypto.randomUUID(), sku, name, onHand: 0, baseUnit: sampleUnit, reserved: 0, createdOn: creationDates[0] };
      products.unshift(product);
      return product;
    },
    async ledger(productId) {
      const product = products.find(item => item.id === productId);
      if (!product?.onHand) return [];
      return [{
        id: `movement-${productId}`, before: 0, after: product.onHand, delta: product.onHand,
        occurredAt: '2026-11-23T08:30:00+07:00',
      }];
    },
  };
}

export default function ProductsPreview({ children }: { children?: ReactNode }) {
  const [catalog] = useState(createPreviewCatalog);
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={queries}>
      {children ?? <Products canWrite canSeeLedger catalog={catalog} />}
    </QueryClientProvider>
  );
}
