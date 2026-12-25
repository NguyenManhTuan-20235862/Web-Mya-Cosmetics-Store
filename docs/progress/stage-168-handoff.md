# Bàn giao chặng 168 — 25/12/2026

**Phạm vi:** Store, nhánh `feature/stage-168-purchase-stocktake-complete`, main gốc `2392d0445cf1ce2b4941245dd56915a708d05e5e` sau PR #92. Một PR vào main. Không thay Origin, không dữ liệu thật, không deploy, không thay Schedule hoặc tự nghiệm thu. Không đổi công thức tiền, giá vốn, nợ hoặc tồn.

## Kết quả từng việc

| Mục | Kết quả và bằng chứng |
|---|---|
| 168.1 — AC-IMP-06/08, RET-AC05, AC-IC-008/036 | Bộ lọc nhiều trạng thái/người tạo/người nhập/trả dùng `many`/`uuidList`; cùng nhóm OR, giữa nhóm AND, query cũ một giá trị tiếp tục chạy, bỏ chọn hết không lọc. Nhập mặc định DRAFT+COMPLETED, hai màn còn lại tất cả, người inactive có nhãn. List/count/tổng/export chung điều kiện và giữ phạm vi Staff. 12/12 PG ở `receipt-directory.test.ts`, `purchase-return-directory.test.ts`, `stocktake-directory.test.ts` qua các lượt; 3/3 `stage-168-multi-filters.spec.ts` tại 390/768/1440. |
| 168.2 — AC-IC-034/049/060/061/062/082, EC-IC-047 | Chọn qua nhiều trang, đổi lọc bỏ chọn; sao theo tài khoản ở header và sidebar mobile, bỏ sao khi lọc thì rời list; 5 kỳ nhanh + tùy chỉnh, ẩn code còn cột đầu mở chi tiết, query/page giữ khi tạo/sửa/quay lại, tự về trang cuối. `stocktake-favorites.test.ts` + `stocktake-files.test.ts` 5/5 PG; `stage-168-stocktake-directory.spec.ts` 3/3 tại ba chiều rộng, CSV đúng hai mã khác trang. Không migration. |
| 168.3 — AC-ICC-002/013, TC-ICC-028 | Tìm nhóm gồm con, giá bán theo quyền, panel Kiểm gần đây trong phiếu đang mở, Admin thấy giá trị lệch tạm tính dùng giá vốn có nguồn và kiểm version; chưa giá vốn không coi là 0. Staff không nhận cost/estimate ở lookup/draft/copy/import, giá bán chỉ entitlement. `stocktake-drafts.test.ts` “168.3 group descendants, sale-price grant and Admin-only draft estimate leave stock unchanged” và 5 suite hồi quy 17/17 PG (có overlap stocktake-files); `stage-168-stocktake-draft.spec.ts` 3/3 exact 200000.500000 hiển thị 200.001đ; không ghi tồn khi lưu nháp. |
| 168.4 — AC-IMP-05/15 | Migration 117 mở preference từ 11→17 cột, rollback giữ thứ tự cột cũ. Sáu cột mới tắt mặc định: mã trả (đủ mã nguồn, theo quyền xem trả), ngày cập nhật (audit thực), tổng lượng, tiền hàng, giảm giá, đã trả NCC (snapshot lúc nhập; không chia khoản trả chung). Không có chiết khấu thanh toán per-receipt nên không tạo số/cột thứ 18. `stage-166-purchase.test.ts` “AC-IMP-05/15: real receipt columns, four-line full totals, linked returns, audit time and money redaction”: 4 dòng/370/tiền hàng 85.000.000, giảm 250.000, cần trả 84.750.000, đã trả 100.000, khoản thanh toán NCC sau đó không thay snapshot. `receipt-workspace.spec.ts` ca AC-IMP-05/15 390/768/1440, lọc 1 dòng tổng 4/370/84.750.000 vẫn nguyên. Staff không nhận tiền/cột nhạy cảm; export giữ quyền. |
| 168.5 — RET-AC15/30 | Trên màn lập: giá nhập trước giảm (snapshot), giá trả đã giảm (net unit, 6 số thập phân khi cần), chỉ đọc; ẩn với Staff chỉ có quyền xem. Ảnh theo quyền Hàng hóa, toggle, sắp mã/tên/lượng không đổi thứ tự payload lưu. `stage-166-purchase.test.ts` “RET-AC15/30 stage 168.5: read-only original and net unit prices, scoped image metadata, unchanged draft order and ledgers” PG 7/7 cả suite tại lượt riêng; hai giá 40k→33.333,333333 và 60k→50k, preview 133.333đ, ledger/nợ không đổi. `purchase-returns.spec.ts` ca RET-AC15/30 5 ca UI unique ở lượt riêng. RET-AC30 đạt; RET-AC15 phần giá của plan đạt, còn Thành tiền từng dòng **trước lưu nháp** của đặc tả gốc chưa đủ, không sao chép công thức tài chính sang trình duyệt. Preview đã lưu đúng. |
| 168.6 — SUP-AC06/18 | Migration 115 thêm province/ward tùy chọn, validate danh mục sẵn có, đổi tỉnh xóa phường không hợp lệ; hồ sơ cũ giữ nguyên address và khu vực/creator unknown. Lưu ID người tạo cho bản mới, tên hiển thị từ user hiện tại; không suy tên/tỉnh cũ hay thêm trạng thái. Cột vùng/phường theo quyền địa chỉ; 3 cột tiền có thể bật/tắt/sắp, export dùng cùng projection và kỳ, prefs hiện hữu giữ 3 cột tiền đã có đến khi đổi. `supplier-directory.test.ts` 5/5, `supplier-export.test.ts` 4/4 (migration up/down/up, từ chối down mất dữ liệu, cap 50k), `supplier-debt.test.ts` 9/9 tại lượt riêng; `stage-168-supplier.spec.ts` 3/3 widths, 14/14 UI NCC hồi quy qua lượt. |
| 168.7 — HH30/33 | PICKUP và carrier DELIVERY_RETURN nối nguồn hàng thật, chính xác mã vận đơn từ line/movement; delivered-customer return chỉ nối nếu nguồn được xác định chính xác, không đoán. Scope giống màn Vận đơn, account hiện tại/revocation/module gate; Staff thiếu quyền hoặc ngoài phạm vi không có mã/link. `stage-168-shipment-ledger.test.ts` 1/1 PG thật, CSV/XLSX khớp, tồn không đổi; `stage-168-shipment-ledger.spec.ts` 6/6 390/768/1440, cùng vận đơn và denial, 1/1 hồi quy receipt ledger. |
| 168.8 — 18 mã còn kiểm tay | `tests/fixtures/run-stage168-browser.mjs` + `stage168-browser.mjs`: browser/HTTP/PostgreSQL/RustFS thật tại loopback riêng, seed API nghiệp vụ 22 PN hoàn thành, 23 THN hoàn thành (trong đó nguồn 5, lần 1 trả 3, lần 2 trả thêm 1), một PN đã trả 10.000đ, một phiếu kiểm tạm, 2 NCC mẫu, Admin và Staff có purchase/stocktake.view/others nhưng không quyền đích. 13 nhóm = 18/18 mã đạt ở lượt cuối; hai lỗi UI nhỏ đã sửa: focus NCC (Escape trả về Chỉnh sửa) và race debounce quick search vs form nâng cao. Regression `stage-168-supplier-focus.spec.ts` 3/3 và `purchase-returns.spec.ts` “RET-AC06 preserves all six search fields when submitting during quick search” 1/1. Không đổi tài chính. |

## 168.8 — đối chiếu 18 mục trên bản ghép

| Mã | Bằng chứng đã chạy |
|---|---|
| AC-IMP-01/03 | Trang 20+2, 22 mã không trùng; chọn ở 2 trang, quay lại vẫn chọn, CSV chính xác 2 mã. |
| RET-AC01/02 | Trang 20+3, 23 mã không trùng; chọn hai trang, CSV đúng 2 phiếu. |
| AC-IMP-14 | Staff có purchase.view/others, thiếu supplier.view/product.view: chữ NCC và SKU hiện, link không hiện. |
| AC-IC-040, TC-IC-015 | Staff có stocktake.view/others mở được phiếu kiểm, SKU dạng chữ, không link. |
| AC-IMP-21 | Copy PN đã trả 10.000đ → nháp chưa cấp mã, giá trống, trả 0, bỏ không phát sinh PN. |
| AC-IMP-26 | Ngắt request directory thật: hiển thị Thử lại, xuất disabled. |
| AC-IMP2-05 | Tạo SKU trong PN, giữ dòng trước và thêm dòng mới; tồn đúng 0, ledger rỗng và mở thẻ kho. |
| RET-AC03 | Mở THN A rồi B, chỉ một inline B. |
| RET-AC06/08 | Cả sáu điều kiện trong URL **và request thật**; kết quả 1, mở lại giữ năm trường nâng cao; sai điều kiện thì empty, abort GET thì lỗi/Thử lại. |
| RET-AC27 | Nguồn 5, đã trả 3 rồi 1 qua API thật, copy giữ 3, còn 1 → lỗi chặn lưu, không tự cắt. |
| SUP-AC08/11 | Ba tab Thông tin/Lịch sử/Nợ lỗi độc lập, retry, danh sách giữ. Tab/Arrow/Home/Enter/Escape/Shift+Tab và focus về opener tại 390/768/1440; đã sửa lỗi thật preflight. |
| SUP-AC12 | Hai màn thật, chọn B ở màn 1, sửa tên B ở màn 2; tải CSV màn 1 có tên mới và không A. |
| SUP-AC21 | Browser route.fetch POST thành công thật rồi abort response; retry payload/id giống hệt, đúng 1 NCC có cùng id. |

Fixture đối soát trước và sau 18 thao tác không ghi nghiệp vụ: tồn 85 = ledger 85, movement 45, quỹ 490.000đ, nợ NCC 840.000đ, 22 PN/23 THN — toàn bộ giống nhau. Dữ liệu mẫu khởi tạo bằng API thật, không phải số dư mở của shop. Lượt cuối `test-results/stage168-final-verified.json` (ignored), 13/13 nhóm chứa 18 mã, exit 0. Các lượt trước bắt lỗi focus, quick-search, locator/cold Vite/PG startup; lượt cuối dùng cache Vite riêng, đợi readiness TCP và kiểm đủ sáu trường request. Không tăng ngưỡng sản phẩm để bỏ lỗi.

## Đề nghị nghiệm thu theo từng mã

| Mã | Đề nghị |
|---|---|
| BE-07 Nhà cung cấp | Đề nghị nghiệm thu phạm vi xử lý/hiển thị đã kiểm 166/167/168.6/8; không có trạng thái ngừng NCC (plan đã loại). |
| BE-08 Nhập hàng | Đề nghị nghiệm thu phạm vi 166/168.1/4/8, tiền/nợ/tồn và các cột có nguồn. Chiết khấu thanh toán chung không phân bổ. |
| BE-09 Trả hàng nhập | Đề nghị nghiệm thu tiền/nợ/tồn/quyền và giá/ảnh/sort/lọc/thao tác 168.1/5/8. Chưa đóng RET-AC15 gốc (Thành tiền từng dòng trước lưu); không đánh đồng với preview đã lưu. |
| BE-10 Kiểm kho | Đề nghị nghiệm thu phạm vi 166/168.1–3/8, lưu nháp không ghi tồn, cân bằng Admin theo luật cũ; điều chỉnh tự động FT-IC-018 vẫn hoãn. |
| BE-11 Thẻ kho | Đề nghị nghiệm thu link/CSV/XLSX/permission và tồn đã kiểm; qty=0 do điều chỉnh giá vốn độc lập vẫn hoãn ADR0019. |

Chủ dự án quyết định nghiệm thu; không tự đổi Schedule. Ma trận 544 dòng: **503 Đạt, 13 Thiếu giao diện, 28 Hoãn, 0 Kiểm tay** (sau review). PRD-AC-51/52 sửa trạng thái theo chứng cứ 153.3/166; HH riêng 9 Đạt/1 Hoãn. Phần Hoãn DEC-166-001 giữ nguyên (ngoài hai dòng cũ dự báo đã làm). 384 tiêu chí sales không sửa, bốn báo cáo còn lại và các phần 169 ngoài scope.

## Kiểm tra tổng hợp

- OpenAPI sinh client khớp sau ghép; full lint, typecheck 3 workspace, unit 150/150 (39 file), build đạt (cảnh báo bundle Vite >500 KB có từ trước).
- PG fixture ghép cuối `51/51` trong 12 suite: stage-166-purchase, receipt-directory, receipt-directory-export, purchase-return-directory, stocktake-drafts, stocktake-directory, stocktake-favorites, stocktake-files, supplier-directory, supplier-export, supplier-debt và stage-168-shipment-ledger; 66.05s. Test tài chính, quyền, migration, trả chung NCC sau phiếu, không đổi công thức.
- Actual browser fixture 18/18 mã, 13/13 nhóm, exit 0. UI các nhóm độc lập và hồi quy qua các lượt như trên; các UI mock chỉ kiểm giao diện, PG thật kiểm nghiệp vụ. UI ghép cuối **53/53** Chromium trên 11 file (2,2 phút, không skip) gồm stage-168-* mới, receipt-workspace, purchase-returns, supplier-directory, stocktake-production và stock-ledger-receipt. Các log proxy từ endpoint phụ không mock không đổi kết quả kiểm, PostgreSQL/HTTP thật đã chạy riêng.
- Hướng dẫn `docs/huong-dan/06-kiem-kho.md`, `08-nhap-hang.md`, `14-het-ton.md` cập nhật; ảnh cũ minh họa vị trí, không giả ảnh mới.
- Chưa benchmark tải 30.000 chứng từ cho bộ lọc mới, chưa UAT khách/người mới, máy in thật/staging, dữ liệu thật, 159/161/162 hoặc Go; không ngoại suy fixture thành nghiệm thu khách.

## Chạy lại 168.8

Runner chỉ nhận DB rỗng `postgresql://mya_dev:mya_dev_local@127.0.0.1:55486/mya_168_test` và S3 mẫu loopback 55688, tạo bucket fixture riêng. Tạo PostgreSQL 18.4 và RustFS 1.0.6 riêng trên hai cổng này, đợi `pg_isready -h 127.0.0.1` thật; bảo đảm cổng 52868/32868 trống. Các mật khẩu trong runner chỉ dành dữ liệu mẫu. Từ checkout Store, env TEST_DATABASE_URL trỏ đúng fixture, chạy `node tests/fixtures/run-stage168-browser.mjs test-results/stage168-final-verified.json`. Runner từ chối DB không rỗng, không dùng .env thật, không trỏ production; dọn đúng container/volume mẫu sau khi lưu kết quả.

CI chuẩn và Origin–Store paired kiểm ở PR; người yêu cầu tự review/sửa/merge.
