import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { QuickAdd, useSettings } from '../products/ProductInfoFields.js';
import { listUnits, unitsKey, goodsUnitsPath } from '../units/unit-catalog.js';
import { listProductAttributes, productAttributesKey, goodsAttributesPath } from './attribute-catalog.js';
import { catalogSettingsPages } from './catalog-settings-pages.js';
import { orderSettingsPath, transactionTimeSection } from '../orders/OrderSettings.js';
import { usersSettingsPath } from '../users/UserSettings.js';
import './goods-settings.css';

const sections = [
  { id: 'thong-tin', name: 'Thông tin hàng hóa' },
  { id: 'danh-muc', name: 'Danh mục hàng hóa' },
  { id: 'thiet-lap-khac', name: 'Thiết lập khác' },
  { id: 'gia-von', name: 'Giá vốn và tồn kho' },
] as const;
const normalize = (s: string) => s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();
const catalogs = catalogSettingsPages;
const targets = [
  { name: 'Quản lý người dùng', href: usersSettingsPath },
  { name: 'Mã vạch', href: '#thong-tin' },
  { name: 'Cho phép thay đổi thời gian giao dịch', href: orderSettingsPath + '#' + transactionTimeSection },
  ...sections.map(s => ({ name: s.name, href: '#' + s.id })),
  { name: 'Đơn vị tính', href: goodsUnitsPath }, { name: 'Thuộc tính', href: goodsAttributesPath },
  ...catalogs.map(c => ({ name: c.name, href: '#' + c.kind })),
];

function CatalogCount({ kind, name, path }: typeof catalogs[number]) {
  const query = useSettings(kind);
  return <div><div id={kind} tabIndex={-1}><p>{name} · {query.isPending ? 'Đang tải…' : query.isError ? <>Không tải được <button type="button" onClick={() => void query.refetch()}>Thử lại</button></> : query.data.length === 0 ? 'Chưa có dữ liệu' : query.data.length}</p>
    {query.isSuccess && !query.data.length && <QuickAdd kind={kind} categories={[]} />}
  </div><Link to={path}>Quản lý {name.toLocaleLowerCase('vi')}</Link></div>;
}

export function GoodsSettings() {
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<string>(sections[0].id);
  const units = useQuery({ queryKey: unitsKey, queryFn: listUnits });
  const attributes = useQuery({ queryKey: productAttributesKey, queryFn: listProductAttributes });
  const matches = targets.filter(item => normalize(item.name).includes(normalize(search)));
  useEffect(() => {
    const update = () => {
      let current: string = sections[0].id;
      for (const section of sections) if ((document.getElementById(section.id)?.getBoundingClientRect().top ?? Infinity) <= 120) current = section.id;
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = sections[sections.length - 1]!.id;
      setActive(current);
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return <div className="goods-settings-layout">
    <aside><nav aria-label="Thiết lập hàng hóa"><Link to="/settings/goods" aria-current="page">Thiết lập hàng hóa</Link><Link to={goodsUnitsPath}>Đơn vị tính</Link><Link to={goodsAttributesPath}>Thuộc tính</Link><Link to={usersSettingsPath}>Quản lý người dùng</Link></nav></aside>
    <article><h1>Thiết lập hàng hóa</h1>
      <label className="field">Tìm thiết lập hàng hóa<input value={search} onChange={e => setSearch(e.target.value)} /></label>
      {search && <nav aria-label="Kết quả tìm kiếm">{matches.length ? matches.map(s => s.href.startsWith('#')
        ? <a key={s.name} href={s.href}>{s.name}</a>
        : <Link key={s.href} to={s.href}>{s.name}</Link>) : <p>Không có kết quả.</p>}</nav>}
      <section tabIndex={-1} id="thong-tin"><h2>Thông tin hàng hóa</h2><p>Mã vạch luôn được hỗ trợ và không bắt buộc.</p></section>
      <section tabIndex={-1} id="danh-muc"><h2>Danh mục hàng hóa</h2>
        <p><Link to={goodsUnitsPath}>Đơn vị tính</Link> {units.isPending ? 'Đang tải…' : units.isError ? <>Không tải được <button type="button" onClick={() => void units.refetch()}>Thử lại</button></> : units.data.length}</p>
        {units.isSuccess && !units.data.length && <Link to={goodsUnitsPath}>Tạo đơn vị tính</Link>}
        <p><Link to={goodsAttributesPath}>Thuộc tính</Link> {attributes.isPending ? 'Đang tải…' : attributes.isError ? <>Không tải được <button type="button" onClick={() => void attributes.refetch()}>Thử lại</button></> : attributes.data.length}</p>
        {attributes.isSuccess && !attributes.data.length && <Link to={goodsAttributesPath}>Tạo thuộc tính</Link>}
        {catalogs.map(item => <CatalogCount key={item.kind} {...item} />)}
      </section>
      <section tabIndex={-1} id="thiet-lap-khac" aria-labelledby="other-goods-settings">
        <h2 id="other-goods-settings">Thiết lập khác</h2>
        <Link to={orderSettingsPath + '#' + transactionTimeSection}>Cho phép thay đổi thời gian giao dịch</Link>
        <p>Xem chính sách tại Thiết lập Đơn hàng.</p>
      </section>
      <section tabIndex={-1} id="gia-von" aria-labelledby="stock-policy-title">
        <h2 id="stock-policy-title">Giá vốn và tồn kho</h2>
        <dl className="goods-policy-list">
          <dt>Phương pháp tính giá vốn</dt><dd>Bình quân gia quyền di động · Chỉ đọc</dd>
          <dt>Ghi nhận giá vốn</dt><dd>Giá vốn cập nhật theo nghiệp vụ kho. Không sửa giá vốn lịch sử tại Thiết lập.</dd>
          <dt>Xuất kho</dt><dd>Không cho bán hoặc xuất vượt tồn khả dụng. Hệ thống kiểm tra lại khi ghi sổ · Chỉ đọc</dd>
          <dt>Phiếu đặt hàng</dt><dd>Không giữ hàng và không làm thay đổi tồn kho.</dd>
          <dt>Lô và hạn sử dụng</dt><dd>Chưa hỗ trợ trong phạm vi hiện tại.</dd>
        </dl>
      </section>
    </article>
    <aside><nav aria-label="Mục lục"><h2>Mục lục</h2>{sections.map(s => <a key={s.id} href={'#' + s.id} aria-current={active === s.id ? 'location' : undefined}>{s.name}</a>)}</nav></aside>
  </div>;
}
