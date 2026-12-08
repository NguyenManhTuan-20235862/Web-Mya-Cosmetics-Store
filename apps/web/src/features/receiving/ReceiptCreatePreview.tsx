import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { creators, formatReceiptMoney, receiptProducts, suppliers, type ReceiptLine } from './receiving-preview-data.js';

const maxQuantity = 1_000_000;
const maxCost = 1_000_000_000;
type EntryLine = ReceiptLine & { discount: number };

const icons = {
  back: <path d="m12 5-7 7 7 7M5 12h14" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></>,
  catalog: <path d="M5 5h5v5H5zm9 0h5v5h-5zm-9 9h5v5H5zm9 0h5v5h-5z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  scan: <path d="M4 8V5h4m8 0h4v3m0 8v3h-4m-8 0H4v-3m4-7v6m4-6v6m4-6v6" />,
  print: <path d="M7 8V4h10v4M7 16H4V9h16v7h-3M7 13h10v7H7z" />,
  view: <><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.5" /></>,
  help: <><circle cx="12" cy="12" r="8" /><path d="M10 9a2 2 0 1 1 3.2 1.6c-.8.6-1.2.9-1.2 1.9m0 2.5v.1" /></>,
  file: <path d="M13 4H6v16h12V9zm0 0v5h5M9 13h6m-6 3h6" />,
  chevron: <path d="m10 6 6 6-6 6" />,
};

const previewTools = [
  { label: 'Quét mã vạch', icon: 'scan' }, { label: 'In phiếu', icon: 'print' },
  { label: 'Xem trước phiếu', icon: 'view' }, { label: 'Hướng dẫn nhập hàng', icon: 'help' },
] as const;

function EntryIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
  );
}

function wholeNumber(value: number, max: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(max, Math.trunc(value))) : 0;
}

function lineAmount({ quantity, cost, discount }: EntryLine) {
  return Math.max(0, quantity * cost - discount);
}

export function ReceiptCreatePreview({ listPath }: { listPath: string }) {
  const { search } = useLocation();
  const [keyword, setKeyword] = useState('');
  const [lines, setLines] = useState<EntryLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [summaryHidden, setSummaryHidden] = useState(false);
  const [fileName, setFileName] = useState('');
  const searchField = useRef<HTMLInputElement>(null);
  const fileField = useRef<HTMLInputElement>(null);
  const supplierId = useId();
  const summaryId = useId();
  const query = keyword.trim().toLocaleLowerCase('vi');
  const options = query ? receiptProducts.filter(product =>
    `${product.sku} ${product.name}`.toLocaleLowerCase('vi').includes(query)) : [];
  const total = lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key === 'F3') {
        event.preventDefault();
        searchField.current?.focus();
      }
    }
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  function addProduct(product: ReceiptLine['product']) {
    setLines(current => current.some(line => line.product.sku === product.sku)
      ? current.map(line => line.product.sku === product.sku
        ? { ...line, quantity: Math.min(maxQuantity, line.quantity + 1) } : line)
      : [...current, { product, quantity: 1, cost: product.cost, discount: 0 }]);
    setKeyword('');
    searchField.current?.focus();
  }

  function updateLine(sku: string, patch: Partial<Pick<EntryLine, 'quantity' | 'cost' | 'discount'>>) {
    setLines(current => current.map(line => line.product.sku === sku ? { ...line, ...patch } : line));
  }

  return (
    <div className="receipt-preview receipt-create" data-summary-hidden={summaryHidden}>
      <section className="receipt-create-items" aria-label="Hàng nhập">
        <header className="receipt-create-toolbar">
          <div className="receipt-create-heading">
            <Link className="button secondary receipt-icon-button" aria-label="Về danh sách" title="Về danh sách"
              to={{ pathname: listPath, search }}><EntryIcon name="back" /></Link>
            <h1>Lập phiếu nhập</h1>
          </div>
          <div className="receipt-entry-search">
            <div className="receipt-entry-search-bar">
              <label className="receipt-entry-search-field">
                <span className="sr-only">Tìm hàng để nhập</span>
                <EntryIcon name="search" />
                <input ref={searchField} type="search" placeholder="Tìm theo mã hoặc tên hàng" maxLength={100}
                  aria-keyshortcuts="F3" value={keyword} onChange={event => setKeyword(event.target.value)}
                  onKeyDown={event => { if (event.key === 'Escape') setKeyword(''); }} />
              </label>
              <kbd>F3</kbd>
              <button type="button" className="receipt-icon-button" aria-label="Chọn từ danh mục" title="Chọn từ danh mục" disabled>
                <EntryIcon name="catalog" />
              </button>
              <button type="button" className="receipt-icon-button" aria-label="Tạo hàng hóa" title="Tạo hàng hóa" disabled>
                <EntryIcon name="plus" />
              </button>
            </div>
            {query && (
              <div className="receipt-create-suggestions">
                {options.length ? (
                  <ul aria-label="Hàng hóa phù hợp">
                    {options.map(product => <li key={product.sku}>
                      <button type="button" onClick={() => addProduct(product)}><strong>{product.sku}</strong> {product.name}</button>
                    </li>)}
                  </ul>
                ) : <p className="receipt-empty" role="status">Không tìm thấy hàng hóa.</p>}
              </div>
            )}
          </div>
          <div className="receipt-entry-tools" role="group" aria-label="Công cụ nhập hàng">
            {previewTools.map(({ label, icon }) => (
              <button key={icon} type="button" className="button secondary receipt-icon-button" aria-label={label} title={label} disabled>
                <EntryIcon name={icon} />
              </button>
            ))}
          </div>
        </header>
        <div className="receipt-entry-workspace" data-has-lines={lines.length > 0}>
          <div className="table-scroll receipt-entry-scroll" role="region" aria-label="Dòng nhập có thể cuộn" tabIndex={0}>
            <table className="data-table receipt-create-line-table">
              <colgroup>
                <col className="receipt-line-index" /><col className="receipt-line-sku" /><col />
                <col className="receipt-line-unit" /><col className="receipt-line-number" span={3} />
                <col className="receipt-line-amount" /><col className="receipt-line-action" />
              </colgroup>
              <thead><tr>
                <th scope="col">STT</th><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col">ĐVT</th>
                <th scope="col" className="numeric">Số lượng</th><th scope="col" className="numeric">Đơn giá</th>
                <th scope="col" className="numeric">Giảm giá</th><th scope="col" className="numeric">Thành tiền</th>
                <th scope="col" aria-label="Thao tác" />
              </tr></thead>
              <tbody>{lines.map((line, index) => {
                const { product, quantity, cost, discount } = line;
                return (
                  <tr key={product.sku}>
                    <td>{index + 1}</td><td>{product.sku}</td>
                    <td className="receipt-create-product">{product.name}</td><td>Cái</td>
                    <td className="numeric">
                      <input type="number" aria-label={`Số lượng ${product.sku}`} min={1} max={maxQuantity} value={quantity || ''}
                        onChange={event => updateLine(product.sku, { quantity: wholeNumber(event.target.valueAsNumber, maxQuantity) })} />
                    </td>
                    <td className="numeric">
                      <input type="number" aria-label={`Đơn giá ${product.sku}`} min={0} max={maxCost} value={cost}
                        onChange={event => updateLine(product.sku, { cost: wholeNumber(event.target.valueAsNumber, maxCost) })} />
                    </td>
                    <td className="numeric">
                      <input type="number" aria-label={`Giảm giá ${product.sku}`} min={0} max={maxCost} value={discount}
                        onChange={event => updateLine(product.sku, { discount: wholeNumber(event.target.valueAsNumber, maxCost) })} />
                    </td>
                    <td className="numeric receipt-line-total">{formatReceiptMoney(lineAmount(line))}</td>
                    <td>
                      <button type="button" className="button secondary" aria-label={`Bỏ dòng ${product.sku}`}
                        onClick={() => {
                          setLines(current => current.filter(item => item.product.sku !== product.sku));
                          searchField.current?.focus();
                        }}>Bỏ</button>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          {!lines.length && (
            <div className="receipt-entry-empty">
              <h2>Thêm sản phẩm từ tệp Excel</h2>
              <button type="button" className="text-link receipt-entry-template" disabled>Tải tệp mẫu Excel</button>
              <input ref={fileField} type="file" accept=".xlsx,.xls" hidden
                onChange={event => setFileName(event.target.files?.[0]?.name ?? '')} />
              <button type="button" className="button receipt-entry-file-button" onClick={() => fileField.current?.click()}>
                <EntryIcon name="file" /> Chọn tệp dữ liệu
              </button>
              {fileName && <p role="status">Đã chọn {fileName}</p>}
            </div>
          )}
        </div>
      </section>
      <button type="button" className="button secondary receipt-icon-button receipt-summary-toggle"
        aria-label={summaryHidden ? 'Mở thông tin phiếu' : 'Thu gọn thông tin phiếu'} aria-expanded={!summaryHidden}
        aria-controls={summaryId} onClick={() => setSummaryHidden(hidden => !hidden)}>
        <EntryIcon name="chevron" />
      </button>
      <section className="receipt-create-summary" id={summaryId} aria-label="Thông tin phiếu">
        <div className="receipt-summary-fields">
          <div className="receipt-summary-top">
            <label className="field">
              <span className="sr-only">Người tạo</span>
              <select defaultValue={creators[0]}>{creators.map(creator => <option key={creator}>{creator}</option>)}</select>
            </label>
            <label className="field">
              <span className="sr-only">Thời gian nhập</span>
              <input type="datetime-local" defaultValue="2026-11-24T14:20" />
            </label>
          </div>
          <div className="receipt-summary-supplier">
            <label htmlFor={supplierId} className="sr-only">Nhà cung cấp</label>
            <select id={supplierId} defaultValue="">
              <option value="">Chọn nhà cung cấp</option>
              {suppliers.map(supplier => <option key={supplier}>{supplier}</option>)}
            </select>
            <button type="button" className="button secondary receipt-icon-button" aria-label="Thêm nhà cung cấp"
              title="Thêm nhà cung cấp" disabled><EntryIcon name="plus" /></button>
          </div>
          <label className="receipt-summary-row">Mã phiếu nhập<input placeholder="Tự động khi lưu" readOnly /></label>
          <label className="receipt-summary-row">Mã đặt hàng nhập<input maxLength={60} /></label>
          <div className="receipt-summary-row">
            <span>Trạng thái</span><span className="receipt-status" data-status="DRAFT">Phiếu tạm</span>
          </div>
          <label className="receipt-summary-row">Số hóa đơn đầu vào<input placeholder="Nhập số hóa đơn" maxLength={60} /></label>
          <div className="receipt-summary-row">
            <span>Tổng tiền hàng <span className="receipt-summary-quantity" title="Tổng số lượng">{quantity}</span></span>
            <output aria-label="Tổng tiền hàng">{formatReceiptMoney(total)}</output>
          </div>
          <label className="receipt-summary-row">Giảm giá
            <input type="number" aria-label="Giảm giá toàn phiếu" min={0} max={maxCost} value={discount}
              onChange={event => setDiscount(wholeNumber(event.target.valueAsNumber, maxCost))} />
          </label>
          <div className="receipt-summary-row receipt-summary-due">
            <span>Cần trả nhà cung cấp</span>
            <output aria-label="Cần trả nhà cung cấp">{formatReceiptMoney(Math.max(0, total - discount))}</output>
          </div>
          <label className="field">
            <span className="sr-only">Ghi chú</span>
            <textarea placeholder="Ghi chú" rows={3} maxLength={500} />
          </label>
        </div>
        <footer className="receipt-summary-footer">
          <p>Dữ liệu mẫu · Lưu và hoàn thành chưa bật</p>
          <div>
            <button type="button" className="button secondary" disabled>Lưu tạm</button>
            <button type="button" className="button" disabled>Hoàn thành</button>
          </div>
        </footer>
      </section>
    </div>
  );
}
