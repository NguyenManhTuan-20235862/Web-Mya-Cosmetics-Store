# Final Review toàn hệ thống — Mya Cosmetics

**Ngày:** 05/12/2026 · **Phiên bản review:** 1.0 · **Trạng thái:** REVIEWED – chưa production-ready; chưa phê duyệt các phương án mới.

## 1. Phạm vi và phương pháp
Nguồn duy nhất: `docs-spec_report_baseline_v1.0.zip`, 274 file (229 Markdown, 45 HTML), 31 đặc tả màn hình; 13.694 dòng Markdown. ZIP CRC hợp lệ; kiểm tra tự động 1.264 lượt liên kết Markdown tương đối tới file, không có đường dẫn file đích bị thiếu. Đây không phải kiểm tra anchor, URL ngoài, nội dung HTML từng dòng hay kiểm thử ứng dụng. Đối chiếu chuyên sâu business rules, screen specs, dependency, permission catalog và final reviews theo luồng tiền/hàng. Toàn bộ file được lập danh mục, nhưng không tuyên bố kiểm chứng thủ công mọi dòng/AC/TC trong 274 file. Không có source code, DB, dữ liệu vận hành hay kết quả chạy test làm chứng cứ. Các mã SYS dưới đây do review đặt, chưa phải quyết định người dùng.

**Kết luận:** đủ để tiếp tục Technical Design và prototyping không ghi dữ liệu, chưa đủ để bật giao dịch tiền/kho thực. 30 màn hình có baseline chức năng giới hạn, RET-002 Draft v0.2. Module Báo cáo 7/7; 85 yêu cầu ảnh còn Pending riêng module này (không phải tổng Pending hệ thống). Không đánh đồng approved với implemented/tested. Không chỉnh sửa 274 file gốc; gói review là addendum.

## 2. Phạm vi 8 module

| Module | Màn hình | Đánh giá |
|---|---:|---|
| Tổng quan | 1 | Read-only; basis thực thu, kho/cost, quyền và feed |
| Hàng hóa | 4 | Product, Price, 2 Stocktake; gate tồn âm, UOM, cost |
| Mua hàng | 6 | NCC 2, nhập 2, trả nhập 2; posting và ledger |
| Đơn hàng | 10 | Booking 3, Invoice 2, Return 2, Ship 1, Delivery 2; RET-002 draft |
| Khách hàng | 1 | Hồ sơ, địa chỉ, ledger, thu nợ |
| Nhân viên | 1 | Profile/account, Admin/Staff, selector |
| Sổ quỹ | 1 | Quỹ, thu/chi, allocation, audit |
| Báo cáo | 7 | 7/7 baseline; view only; nguồn/gate chưa đóng |

Nguồn: `00-overview/screen-inventory.md`, `00-overview/module-inventory.md`, `07-management/reviews/reports/report-module-final-review-v1.0.md`. Chi tiết đường dẫn màn hình trong phụ lục.

## 3. Ma trận nghiệp vụ xuyên module (quy tắc hiện hành)

| Sự kiện nguồn | Kho/cost | Công nợ/tiền | Doanh thu/báo cáo |
|---|---|---|---|
| Tạo/Sao chép SKU | Tồn 0; không lấy tồn gốc | Không | Không |
| Kiểm kho lưu tạm | Không | Không | Không |
| Kiểm kho cân bằng | Delta một lần; snapshot cost; cấm hủy baseline | Không thu/chi | Không là doanh thu |
| Thiết lập giá | Không thay tồn/cost; snapshot giá | Không | Không hồi tố hóa đơn |
| Nhập hàng hoàn thành | Tăng theo base unit; WAC khi hợp lệ | Tăng phải trả; giảm theo tiền thực chi, voucher một lần | Báo cáo NCC theo giá trị nhập; không phải thực chi |
| Trả hàng nhập | Giảm lượng, cost bình quân hiện hành; chặn quá tồn | Cấn nợ NCC/nhận hoàn thực tế theo BR-RET | Trừ giá trị trả NCC; variance riêng, chưa chốt accounting |
| Lưu/hoàn thành phiếu đặt | Không giữ/trừ tồn, KH đặt là nhu cầu | Cọc thực nhận nếu có; không giả thu | Không doanh thu order-only |
| Chuyển phiếu đặt → tab hóa đơn | Chưa ghi kho lúc mở tab | Không thu lại cọc | Không tự ghi doanh thu |
| Hóa đơn tại shop ghi nhận | Xuất một lần tại sự kiện hợp lệ; cost lịch sử | Bán và thu là sự kiện khác nhau | Giá trị giao dịch vs tiền đủ điều kiện |
| Hóa đơn giao hàng ghi nhận | Chưa xuất; sinh vận đơn Chờ xử lý | COD dự kiến không phải thực thu | Không suy diễn thu tiền |
| Đã lấy hàng | Xuất một lần, cost lịch sử | Không mặc định thu tiền | Không nhân doanh thu khi giao lại |
| Giao thành công | Không xuất thêm | COD chỉ ghi khi xác nhận thực nhận | Hóa đơn Hoàn thành; tiền độc lập |
| Chuyển hoàn thực nhận | Nhập lượng đã xuất đủ điều kiện, không trùng RET | Tài chính Pending | Hóa đơn Không giao được; không tự hoàn tiền |
| Trả khách hợp lệ | Chỉ nhập thực nhận bán được đã xuất; cost lịch sử | Giảm nợ gốc trước; hoàn thực chi sau | Giá trị trả khác tiền thực hoàn; RET-002 gate |
| Thu nợ/COD thực nhận | Không | Voucher duy nhất; giảm nợ theo nguồn | Chỉ phần tiền hàng đủ điều kiện mới ghi BR-REV |
| Điều chỉnh công nợ | Không | Delta, không dòng tiền | Không tạo doanh thu |
| Chuyển quỹ | Không | Hai bút toán đối ứng, tổng quỹ không đổi | Không doanh thu/chi phí |
| Dashboard/Báo cáo | Chỉ đọc | Chỉ đọc | Basis, scope, snapshot và quyền rõ |

Căn cứ: `04-business-rules/inventory-rules.md` L9–34; `revenue-rules.md` L4–49; `booking-rules.md` BR-BOOK-01–06; `sales-return-rules.md` BR-SRET-05–16; `cashbook-rules.md` BR-CASH-001–017; `delivery-rules.md` DEL-D54–74; `purchase-return-rules.md` BR-RET-40–47. Các dòng là tóm lược có điều kiện, không phải quyền bật posting.

## 4. Phát hiện và rủi ro ưu tiên

P0 = chặn bật nghiệp vụ ghi thực hoặc dữ liệu nhạy cảm; P1 = cần chốt trước module bị ảnh hưởng/đối soát; P2 = vệ sinh tài liệu hoặc UI, không chặn toàn dự án. Không tự gắn tất cả Pending thành P0.

### SYS-01 — P0 — Kho bị kẹt khi bán âm (xung đột vận hành)
`04-business-rules/inventory-rules.md` L9 cho bán dẫn tồn âm; `purchase-receipt-create-rules.md` L30 BR-IMP2-24 chặn cả phiếu nếu SKU đang âm. DEP-DASH-004/DEP-IC-003/DEP-IMP-014 chưa đóng. Ví dụ tồn 2, bán 3 → −1, nhập 10 bị chặn; không được ép kiểm kho ghi sai để né chặn. **Đề xuất cần duyệt:** A chặn bán/xuất vượt tồn trong MVP (thay quyết định cũ, chỉ nếu duyệt); B giữ bán âm nhưng xây hợp đồng nhập bù/cost tạm và điều chỉnh cost có audit, thử case vượt qua 0, không chỉ WAC thông thường. Cho đến khi chọn, không bật luồng âm. Không tự coi B đã duyệt.

### SYS-02 — P0 — Trả hàng/đổi hàng chưa có hợp đồng commit đầy đủ
`04-business-rules/sales-return-rules.md` BR-SRET-06–16 và phần bổ sung RET-002; `07-management/dependency-register.md` L265 DEP-SRET-010; `02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md` v0.2. Lượng trả lũy kế, cap nợ/hoàn và restock đủ điều kiện đã chốt, nhưng sự kiện hợp lệ, nhiều cost nguồn, phí, thuế, hàng đổi và rollback chưa chốt. Ảnh 5/6 đã đính chính, không là lỗi. **Đề xuất:** ưu tiên trả theo hóa đơn hoàn tất, tách trạng thái nhận hàng và hoàn tiền; hàng đổi chỉ bật khi xác nhận netting, liên kết hai chứng từ, phân bổ tiền không tạo thu/chi giả, handling lỗi một vế. Trả nhanh/hoàn riêng giữ Pending. Không gọi draft là production-ready.

### SYS-03 — P0 — Checkout/cọc/công nợ và posting một lần
`07-management/dependency-register.md` L219, L234, L325; `revenue-rules.md` L4–6,19,41; `cashbook-rules.md` BR-CASH-008/009. Rule canonical đã có: order không doanh thu, cọc đã nhận không thu lần hai, thu nợ chỉ tiền mới đủ điều kiện. Còn cutoff cọc qua kỳ, cọc dư/hủy/hoàn, nhiều phương thức/tiền thừa, credit chưa phân bổ và partial. **Đề xuất:** MVP chuyển toàn bộ phần chưa xử lý theo BOOK; mỗi payment/cash event immutable ID, allocation riêng; không mở partial conversion hoặc vượt nghĩa vụ chưa chốt. Dùng transaction nội bộ và retry idempotent; thanh toán ngoài hệ thống không giả rollback hoặc tự xác minh tiền. Cần state matrix và invariant test trước commit.

### SYS-04 — P0 — COD, giao thất bại và chuyển hoàn
`inventory-rules.md` L31–34, `revenue-rules.md` L27–30; `delivery-rules.md` DEL-D54–74; dependency DEP-SHIP-02/03 và DEP-DEL-02/03/04. Mốc xuất Đã lấy hàng đã chốt, không phải lỗi. Còn custody người giao giữ tiền, thời điểm shop thực nhận, COD một phần, phân bổ ship/cọc, hủy trước/sau xuất và chuyển hoàn thiếu/hỏng. **Đề xuất:** hai trạng thái giao và tiền độc lập, xác nhận tiền thực tế theo quyền, không nhận tiền tự động; phân biệt người giao thu và shop nhận nếu có custody; mỗi lần bàn giao/thu có reference; đối soát thủ công và xử lý ngoại lệ trước bật COD. Không mở carrier API, đối tác, dòng tiền giao hàng.

### SYS-05 — P0 — Hủy/đảo giao dịch và thời gian hiệu lực
`cashbook-rules.md` BR-CASH-013/014 và bất biến; `purchase-receipt-create-rules.md` BR-IMP2-27; `sales-return-rules.md` BR-SRET-14; `stocktake-rules.md` cấm hủy BALANCED. Thiếu ma trận hủy theo trạng thái liên chứng từ, allocation, inventory, cost, refund và kỳ đã lập báo cáo. **Đề xuất:** immutable posted fact, chỉ hủy phiếu tạm đã duyệt, các posted reversal cần hợp đồng riêng; giữ ngày nghiệp vụ và posted_at, không tự sửa lịch sử; chỉ giao dịch tiền thật mới có cash movement. Không thêm khóa sổ tháng (ngoài scope) chỉ vì cần quy tắc cutoff. Các thao tác chưa rõ giữ disabled.

### SYS-06 — P0 — Định danh giao dịch và RBAC chưa đủ để mở quyền
`employee-rules.md` BR-EMP-006/008/009/010/011, L32; `07-management/employee-permission-catalog-v0.1.md` (mã ứng viên); DEP-EMP-01–04. Admin/Staff và deny-by-default đã chốt, chưa có action × field × state × scope × endpoint hoàn chỉnh, catalog báo cáo chưa cuối. **Đề xuất:** ma trận quyền theo hành động và trường; Staff không tự cấp quyền; dữ liệu nhạy cảm phải lọc trước aggregate, drilldown, export và activity; kiểm Last Admin, thu hồi phiên, audit, MFA/session/recovery chọn trước production. Không yêu cầu người tạo do client gửi. Kiểm tra route và API trực tiếp, không chỉ UI.

### SYS-07 — P1 — Basis doanh thu có chủ ý khác nhau nhưng tên dễ gây hiểu nhầm
`revenue-rules.md` L4–6,45–49; `SCR-REPORT-002.md` L30,40–46,74; `report-goods-rules.md` L5–9; `report-customer-rules.md` BR-RCUST-005/006; `report-employee-rules.md` BR-REMP-001/005; `customer-rules.md` L25,34. Dashboard/Cuối ngày mặc định thực thu; Báo cáo Bán hàng hỗ trợ hai basis, Hàng hóa/Khách/Nhân viên dùng giá trị giao dịch; lợi nhuận cùng cơ sở cost giao dịch. Đây không phải mâu thuẫn số liệu. **Đề xuất:** ghi rõ "Doanh thu tiền hàng thực thu" vs "Doanh thu thuần theo giao dịch" trên UI/export; đối soát chỉ cùng basis/kỳ/quyền/phạm vi. Cần mapping ngày bán đủ điều kiện cho hóa đơn giao, mốc return hợp lệ và lợi nhuận khi xuất kho khác ngày bán; không ghép tiền thu kỳ này với cost kỳ khác.

### SYS-08 — P1 — UOM, allocation và làm tròn xuyên chứng từ
`inventory-rules.md` L16; `revenue-rules.md` L13; `sales-return-rules.md` mục V_src/Q_src; `report-goods-rules.md` L13,25–29; PRD-DEP-02/14. Tồn base unit duy nhất đã chốt. Cần precision, factor snapshot bất biến, rounding và chia phần dư, đơn vị không tương thích, nhóm hàng nhiều nhóm. **Đề xuất:** VND nguyên, lượng decimal theo master UOM; phân bổ theo tỷ trọng và quy tắc phần dư ổn định, tổng tuyệt đối khớp nguồn; trả lũy kế không vượt giá trị nguồn; không cộng số lượng không tương thích. Dữ liệu thiếu N/A, không gán 0. Chi tiết giới hạn số cần Technical Design.

### SYS-09 — P1 — Công nợ tổng vs chi tiết hóa đơn và số dư âm
`customer-rules.md` L35–43,54; `supplier-rules.md` R30–32 và L39; `cashbook-rules.md` BR-CASH-009/014; DEP-CUS-01/02, DEP-BOOK-004. Điều chỉnh target−old không sửa chi tiết; dư tổng có thể khác tổng hóa đơn do delta/credit. **Đề xuất:** một ledger signed theo đối tượng, allocation bảng riêng, điều chỉnh và khoản chưa phân bổ có dòng cầu nối; không trừ credit hai lần, không ghi cash giả; chặn vượt nợ chưa được hỗ trợ, xử lý số âm/ứng trước theo hợp đồng riêng. Hàng trả ưu tiên nợ hóa đơn gốc (khách) khác cấn NCC theo cùng NCC; không áp quy tắc khách cho NCC.

### SYS-10 — P1 — Dữ liệu lịch sử và hiệu lực giá
`pricing-rules.md` L5–9; `SCR-PRICE-001.md` L41,54,161,255–257; `customer-rules.md` L29,44; DEP-CUS-06. Bỏ nhóm khách đã được supersede rõ, không còn lỗi logic. Còn migration cấu hình nhóm, điều kiện người tạo với người bán khác actor, bảng hết hiệu lực khi tab đang mở, import/giá thiếu và quyền bulk. **Đề xuất:** giữ giá snapshot chứng từ, chọn bảng hợp lệ lúc giao dịch mới; nếu giá đang lập không còn hợp lệ yêu cầu xác nhận lại, không tự đổi giá lịch sử. Không xóa dữ liệu nhóm cũ tự động; migration review trước áp dụng. Bảng giá chung và ƯU ĐÃI giữ phạm vi đã chốt.

### SYS-11 — P1 — Phạm vi Kênh bán không thống nhất với cách diễn đạt tổng quát
`SCR-ORD-INV-002.md` L55,100,363: ngoại lệ đã duyệt INV2-D16 giữ Kênh bán trên create; danh sách, đặt hàng và Báo cáo không làm. `invoice-create-rules.md` L20–22. Không được xóa ngoại lệ chỉ vì các màn khác bỏ kênh; cũng không bật tạo kênh (Pending). **Cần quyết định mới:** giữ ngoại lệ create đúng baseline hay bỏ toàn hệ thống để giảm scope. Đề xuất B bỏ trường create nếu chủ shop thật sự không dùng; chưa sửa baseline. Tương tự QR khách khác QR hóa đơn, nhóm NCC khác nhóm khách, không xóa nhầm.

### SYS-12 — P2 — Mô tả lịch sử trong tài liệu dễ được đọc thành yêu cầu hiện hành
`SCR-ORD-RET-001.md` L7 còn nói RET-002 chưa có ảnh trong đoạn đầu; RET-002 v0.2 có 6 ảnh. `module-inventory.md` mục Đơn hàng ghi Invoice create v1.0 trong khi `screen-inventory.md` và spec ghi v1.0.3; INV list v1.0.1 vs v1.0.2. `invoice-create-rules.md` L148 nói mốc xuất còn chờ nhưng L164–167 đã supersede. `customer-rules.md` L25 phân biệt BR-CUST Dashboard và BR-CUS hồ sơ. **Đề xuất:** giữ lịch sử, thêm cờ HISTORICAL/SUPERSEDED và current-rule pointer tại đầu file; inventory dùng version hiện tại. Không tự thay đổi quyết định. Đây là nợ quản trị, không phải yêu cầu mới về hành vi.

## 5. Danh mục chức năng và thứ tự thực hiện
- Foundation: định danh Employee/Customer/Supplier/Product/SKU/UOM, shop/timezone, phân quyền, audit, danh mục quỹ và price. Khóa các action Pending.
- Inventory core: ledger, snapshot, rounding, concurrent version/idempotency; nhập và kiểm kho, giá vốn; sau khi chốt SYS-01 mới cho nghiệp vụ có âm. Trả hàng nhập tách variance.
- Transaction core: POS tại shop, hóa đơn, đặt hàng/cọc, Sổ quỹ và công nợ cùng contract; không bật thu tiền khi thiếu nguồn. Giao hàng và COD theo state machine đã chốt nhưng cần custody. RET-002 sau hợp đồng.
- Read models: Dashboard, 7 báo cáo, lịch sử, giao hàng; source-qualified, snapshot nhất quán, UI state N/A. Không làm kênh bán report/tài chính report, lương, carrier, nhóm khách.
- Verification: unit/integration/E2E, permission denial, đối soát ngày và nguồn, backup/restore, migration dry run trên dữ liệu giả; không thử các nút ghi trên shop thật.

## 6. Ma trận RBAC khung (PROPOSED, không thay catalog)

| Nhóm | Admin | Staff | Điều kiện |
|---|---|---|---|
| Hồ sơ nhân viên/quyền, quỹ opening/category/account | Quản trị theo phạm vi | Không | Last Admin, audit, no privilege escalation |
| Product/Price/Inventory | Theo action đã hỗ trợ | Cấp từng action | Tách cost, saleprice; không mở Pending |
| Sales/Booking/Shipment | Theo action/state | Cấp từng action và scope | Creator bất biến; đổi assignee khác quyền |
| Customer/Supplier debt | Theo action | Tách view, pay/collect, adjust | Không tự đọc PII hoặc nợ vì được bán |
| Cashbook | Theo action | Thu/chi/transfer tách | Tách quỹ, amount view, cancel/print/export |
| Dashboard/Report | Theo module, field | Scope cá nhân hoặc được cấp | Lọc trước aggregate; cost/profit/revenue độc lập |
| Audit/export/in | Quyền riêng | Quyền riêng | Không rò qua link, tooltip, export, API |

Cần permission ID canonical và mapping endpoint/state, catalog báo cáo từng mối quan tâm. Mọi trường/chức năng chưa rõ deny-by-default; không thay quy tắc nguồn bằng quyền Admin.

## 7. Kịch bản đối soát chéo (đề xuất test; chưa chạy)

| ID | Dữ liệu giả lập | Kỳ vọng kiểm tra |
|---|---|---|
| XTC-01 | SKU 10 × 100.000; nhập 5 × 160.000 | 15, cost 120.000; tổng value 1.800.000; không thay giá bán |
| XTC-02 | Tồn 2, bán 3, nhập 10 | Theo SYS-01 đã chọn; không kẹt hoặc ghi sai cost, không test như đã chốt |
| XTC-03 | Kiểm kho hệ thống 10, đếm 8, hệ thống đổi 9 trước commit | Recheck version; chỉ delta trên snapshot hợp lệ, retry không sinh đôi |
| XTC-04 | Đặt 2, cọc 100.000, tạo tab hóa đơn | Không giữ/trừ kho; 1 khoản thu cọc, chưa doanh thu; không ghi lại khi mở tab |
| XTC-05 | Hóa đơn hàng 1.000.000, nhận cọc đã thu 300.000, thu thêm 700.000 | Tổng cash thu 1.000.000 qua hai sự kiện; đủ điều kiện BR-REV 1.000.000, không 1.300.000 |
| XTC-06 | Bán 1.000.000, thu 700.000, trả 400.000, nợ 300.000 | Cấn 300.000; hoàn 100.000 khi thực chi; net giao dịch 600.000, thực thu ròng 600.000 sau hoàn; trước hoàn thực thu 700.000 |
| XTC-07 | Giao 2 SKU, lấy hàng, gửi lại request, giao thành công | Xuất đúng 2 một lần; không xuất thêm; COD chưa thu nếu chưa có event |
| XTC-08 | Đã xuất 3, nhận chuyển hoàn 2, RET trùng 2 | Tổng nhập lại tối đa 2 đã thực nhận trong ví dụ; từ chối trùng theo source |
| XTC-09 | Trả nhập 1 có giá trị R 150.000, cost K 120.000 | Tồn giảm 1; giá trị trả khác cost; variance 30.000 riêng, không tự tính doanh thu |
| XTC-10 | Bán 3 đơn vị có ròng 100.000, trả 1+1+1 | Tổng giá trị trả đúng 100.000; mỗi lần không vượt phần dư; rounding cần duyệt |
| XTC-11 | Chuyển 500.000 từ tiền mặt sang ngân hàng | Hai vế, tổng quỹ không đổi, không doanh thu/công nợ |
| XTC-12 | Điều chỉnh nợ 200.000 → 170.000 | Delta −30.000; không tạo voucher, không tự sửa hóa đơn |
| XTC-13 | Bán tháng A, thu tháng B, trả tháng C | Report transaction và cash basis đúng kỳ riêng; không đòi bằng nhau giữa basis |
| XTC-14 | Staff không quyền giá vốn gọi API export/lợi nhuận | Không lộ cost qua tổng, tooltip, file, link, lỗi; deny phù hợp |
| XTC-15 | Đổi tên hoặc disable seller sau giao dịch | Ledger/source giữ ID/snapshot; lịch sử lọc được, giao dịch mới không chọn inactive |
| XTC-16 | Hàng đổi giá trị trả 759.000, hàng mới 39.000 | UI net 720.000; posting chỉ chạy sau SYS-02; không thu 39.000 giả nếu cấn thực tế |
| XTC-17 | Cùng event retry và hai người hoàn thành cùng nguồn | Một commit hợp lệ; không vượt số lượng/credit; audit và rollback phù hợp |
| XTC-18 | Lọc nhiều nhóm hàng chứa cùng SKU | Không nhân dòng; tổng theo snapshot, xuất khớp chart cùng basis |

## 8. Các quyết định cần xác nhận (không phải hỏi lại nội dung đã chốt)
1. SYS-01: A chặn xuất âm MVP hay B giữ xuất âm và chốt thuật toán nhập bù/cost trước? Đề xuất A cho MVP nếu shop không cần bán âm.
2. SYS-02: ưu tiên trả theo hóa đơn và tách nhận/hoàn; hàng đổi chỉ bật khi hợp đồng netting và chứng từ được duyệt? Đề xuất đồng ý.
3. SYS-03: MVP chỉ chuyển toàn bộ phần chưa xử lý, cọc/tiền thực nhận qua ledger chung, chưa bật cọc dư/partial/vượt nợ? Đề xuất đồng ý, giữ quy tắc nguồn.
4. SYS-04: giao hàng nội bộ, COD xác nhận tiền thực nhận độc lập và chưa bật tự động đối soát/custody khi chưa có contract? Đề xuất đồng ý.
5. SYS-05: chỉ mở hủy đã chốt ở phiếu tạm; posted reversal chưa đủ hợp đồng giữ Pending? Đề xuất đồng ý.
6. SYS-07: ghi nhãn basis rõ và đối soát cùng basis; giá trị giao dịch giao hàng/cutoff cần workshop riêng? Đề xuất đồng ý.
7. SYS-08/09: chốt nguyên tắc decimal/UOM lịch sử, phân bổ phần dư, ledger signed + allocation, không ghi tiền giả; chi tiết số và ngoại lệ tách Technical Design? Đề xuất đồng ý.
8. SYS-11: giữ Kênh bán chỉ ở create (A, theo baseline) hay bỏ cả create (B, giảm phạm vi)? Đề xuất B, không tự thay.
9. SYS-06: RBAC action/field/state/scope + backend deny-by-default; tách quyền tiền, cost, lợi nhuận, công nợ, xuất; kiểm auth/session/audit trước production? Đề xuất đồng ý.
10. SYS-12: chuẩn hóa version và đánh dấu lịch sử, giữ nguyên quyết định đã duyệt; tạo current rule index khi cập nhật baseline sau review? Đề xuất đồng ý.

## 9. Release gate và tiêu chí đóng
- G0: 10 quyết định review xử lý, xác định scope MVP và các action bị khóa; không cần 85 ảnh báo cáo để bắt đầu schema/design.
- G1: canonical event/state contract, precision, cutoff, ID, R/W boundary, permission matrix; dependency mapped tới owner và tiêu chí nghiệm thu. Pending UI chỉ chặn chức năng liên quan nếu không có thiết kế thay thế được duyệt.
- G2: chạy test thực tế trên môi trường thử nghiệm; đối soát kho, debt, cash, revenue, report; không sai/đếm trùng; test concurrency và permissions; xác minh dữ liệu thiếu, không giả 0.
- G3: migration dry-run, backup/restore thử, UAT chủ shop, log giám sát, rollback plan; chưa có chứng cứ hiện tại. Không tuyên bố production-ready.

## 10. Phụ lục và bằng chứng
`System_Pending_Register_v1.0.md` giữ nguyên dòng nguồn từ dependency/reference registers có từ khóa Pending/Partial/Deferred/EXCLUDED, không biến thành danh sách đã triage toàn bộ; `System_Source_Manifest_v1.0.md` ghi SHA256 mọi file nguồn và màn hình. Gói review chỉ bổ sung tài liệu, không sửa baseline. Các source path tương đối tới root docs-spec, có thể tra cứu trong ZIP.
