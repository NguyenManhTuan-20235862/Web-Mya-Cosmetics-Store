import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { QuickAdd, useSettings } from '../products/ProductInfoFields.js';
import { listUnits, unitsKey, goodsUnitsPath } from '../units/unit-catalog.js';
import { listProductAttributes, productAttributesKey, goodsAttributesPath } from './attribute-catalog.js';
import { catalogSettingsPages } from './catalog-settings-pages.js';
import { orderSettingsPath, transactionTimeSection } from '../orders/OrderSettings.js';
import { priceListSettingsPath } from './settings-menu.js';
import { SettingsCard, SettingsRow, SettingsToc } from './SettingsRows.js';
import { SettingsSidebar } from './SettingsSidebar.js';

const sections = [
  { id: 'thong-tin', name: 'Thông tin hàng hóa' },
  { id: 'gia-von', name: 'Giá vốn, tồn kho' },
  { id: 'thiet-lap-khac', name: 'Khác' },
] as const;
const transactionTime = 'Cho phép thay đổi thời gian giao dịch';
const targets = [
  { name: 'Mã vạch', href: '#thong-tin' },
  { name: transactionTime, href: orderSettingsPath + '#' + transactionTimeSection },
  { name: 'Giá vốn, tồn kho', href: '#gia-von' },
];
const catalogNotes = {
  categories: 'Quản lý hàng hóa theo chủng loại, công năng.',
  brands: 'Quản lý hàng hóa theo thương hiệu hoặc dòng sản phẩm.',
  locations: 'Quản lý hàng hóa theo nơi bày bán hoặc lưu trữ như giá, kệ, tủ.',
};

type Count = { isPending: boolean; isError: boolean; data: unknown[] | undefined; refetch: () => unknown };

function CountRow({ name, note, to, query, create }: { name: string; note: string; to: string; query: Count; create: ReactNode }) {
  const unit = name.toLocaleLowerCase('vi');
  return <SettingsRow name={name} note={note} to={to}>{query.isPending ? 'Đang tải…'
    : query.isError || !query.data ? <>Không tải được <button type="button" className="text-link" onClick={() => void query.refetch()}>Thử lại</button></>
    : query.data.length ? query.data.length.toLocaleString('vi-VN') + ' ' + unit : <>Chưa có {unit} {create}</>}</SettingsRow>;
}

function CatalogRow({ kind, name, path }: typeof catalogSettingsPages[number]) {
  return <CountRow name={name} note={catalogNotes[kind]} to={path} query={useSettings(kind)}
    create={<QuickAdd kind={kind} categories={[]} trigger={<button type="button" className="text-link">Tạo {name.toLocaleLowerCase('vi')}</button>} />} />;
}

export function GoodsSettings() {
  const units = useQuery({ queryKey: unitsKey, queryFn: listUnits });
  const attributes = useQuery({ queryKey: productAttributesKey, queryFn: listProductAttributes });
  return <div className="goods-settings-layout">
    <SettingsSidebar label="Thiết lập" extra={targets} />
    <article className="settings-cards"><h1 className="sr-only">Thiết lập hàng hóa</h1>
      <SettingsCard id="thong-tin" titleId="goods-info" title="Thông tin hàng hóa">
        <SettingsRow name="Mã vạch hàng hóa" note="Quản lý hàng hóa bằng mã vạch. Không bắt buộc nhập.">Luôn bật</SettingsRow>
        <CountRow name="Đơn vị tính" note="Quản lý hàng hóa theo đơn vị tính khác nhau như hộp, lốc, thùng." to={goodsUnitsPath} query={units}
          create={<Link className="text-link" to={goodsUnitsPath}>Tạo đơn vị tính</Link>} />
        <CountRow name="Thuộc tính" note="Quản lý hàng hóa theo đặc điểm riêng như màu sắc, dung tích." to={goodsAttributesPath} query={attributes}
          create={<Link className="text-link" to={goodsAttributesPath}>Tạo thuộc tính</Link>} />
        {catalogSettingsPages.map(item => <CatalogRow key={item.kind} {...item} />)}
      </SettingsCard>
      <SettingsCard id="gia-von" titleId="stock-policy-title" title="Giá vốn, tồn kho">
        <SettingsRow name="Phương pháp tính giá vốn" note="Giá vốn cập nhật theo nghiệp vụ kho. Không sửa giá vốn lịch sử tại Thiết lập.">Bình quân gia quyền di động · Chỉ đọc</SettingsRow>
        <SettingsRow name="Xuất kho" note="Không cho bán hoặc xuất vượt tồn khả dụng. Hệ thống kiểm tra lại khi ghi sổ.">Chỉ đọc</SettingsRow>
        <SettingsRow name="Phiếu đặt hàng" note="Không giữ hàng và không làm thay đổi tồn kho.">Chỉ đọc</SettingsRow>
        <SettingsRow name="Lô và hạn sử dụng" note="Chưa hỗ trợ trong phạm vi hiện tại." />
      </SettingsCard>
      <SettingsCard id="thiet-lap-khac" titleId="other-goods-settings" title="Khác">
        <SettingsRow name="Thiết lập giá" note="Quản lý bảng giá và giá bán của từng hàng hóa." to={priceListSettingsPath} />
        <SettingsRow name={transactionTime} note="Xem chính sách tại Thiết lập Đơn hàng." to={orderSettingsPath + '#' + transactionTimeSection} />
      </SettingsCard>
    </article>
    <SettingsToc sections={sections} />
  </div>;
}
