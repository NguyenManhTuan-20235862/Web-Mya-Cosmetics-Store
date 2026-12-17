# System Functional Baseline v1.0 — Mya Cosmetics

**Ngày chốt:** 05/12/2026 · **Phạm vi:** hệ quản trị một cửa hàng, một kho · **Trạng thái:** CONFIRMED – baseline cấp hệ thống có giới hạn; chưa production-ready.

## 1. Thẩm quyền và phạm vi

Nguồn: `docs-spec_system_review_v1.0.zip` (278 file); [báo cáo rà soát](reviews/System_Cross_Module_Review_v1.0.md). Chủ dự án xác nhận: Câu 1 A, câu 8 B, đồng ý 8 đề xuất còn lại. Tài liệu này là lớp quy tắc hiện hành, ưu tiên hơn nội dung cũ chỉ tại điểm mâu thuẫn được nêu. Các tài liệu cũ tiếp tục có hiệu lực ở phần không mâu thuẫn; tài liệu tham khảo ảnh và decision log lịch sử không phải lệnh triển khai. Không thay trạng thái SCR-ORD-RET-002 Draft v0.2; 30/31 màn có baseline chức năng giới hạn. 8 module, 31 màn; không bổ sung Kênh bán, nhóm khách hàng, đối tác giao hàng, dòng tiền giao hàng, báo cáo tài chính, tính lương. Không thay mã nguồn hoặc dữ liệu shop.

## 2. Quyết định cấp hệ thống (CONFIRMED)

| ID | Câu / phát hiện | Quy tắc hiện hành | Trạng thái triển khai |
|---|---|---|---|
| SFB-01 | 1A / SYS-01 | Cấm bán/xuất vượt tồn trong MVP. Phiếu đặt không giữ/trừ tồn, vẫn được đặt vượt tồn. | Chính sách chốt; gate cost, đồng thời và dữ liệu tồn âm cũ chưa đóng |
| SFB-02 | 2 / SYS-02 | Ưu tiên trả theo hóa đơn hoàn tất; tách nhận hàng và hoàn tiền; đổi hàng chỉ bật khi có hợp đồng hai chứng từ. | RET-002 vẫn Draft; Trả nhanh/đổi hàng và ngoại lệ Pending |
| SFB-03 | 3 / SYS-03 | Nguồn thanh toán dùng chung; mỗi khoản thực thu/chi ghi nhận một lần; cọc không thu lại khi phân bổ. | Hợp đồng allocation, cutoff và reversal cần hoàn tất |
| SFB-04 | 4 / SYS-04 | COD thực nhận xác nhận thủ công, độc lập trạng thái giao; đối soát phức tạp Pending. | Custody, partial COD, phí, chuyển hoàn ngoại lệ Pending |
| SFB-05 | 5 / SYS-05 | Chỉ mở hủy đã có quy tắc đầy đủ; không xóa lịch sử giao dịch đã ghi nhận. | Reversal theo loại chứng từ chưa chốt |
| SFB-06 | 6 / SYS-07 | Phân biệt doanh thu tiền hàng thực thu và doanh thu thuần theo giao dịch; chỉ đối soát cùng basis/kỳ/phạm vi. | Mapping cutoff và mốc đủ điều kiện chưa hoàn tất |
| SFB-07 | 7 / SYS-08,09,10 | Hợp đồng chung UOM, làm tròn, allocation, công nợ và snapshot lịch sử. | Chi tiết precision, phần dư, ngoại lệ cần chốt |
| SFB-08 | 8B / SYS-11 | Bỏ Kênh bán toàn hệ thống, kể cả POS tạo hóa đơn. | Phạm vi chốt; cần kiểm tra UI/API/export khi triển khai |
| SFB-09 | 9 / SYS-06 | Admin/Staff; quyền chi tiết và tách quyền xem dữ liệu tài chính nhạy cảm. | Ma trận quyền, API enforcement và test chưa hoàn tất |
| SFB-10 | 10 / SYS-12 | Quy tắc hiện hành có ưu tiên, lưu lịch sử quyết định và phiên bản. | Lớp override và chỉ mục đã lập; chưa refactor toàn bộ tài liệu |

## 3. Hợp đồng nghiệp vụ bắt buộc

### 3.1 Kho và chứng từ

- Mỗi SKU vật lý có một số tồn cơ bản; lượng xuất là tổng mọi dòng/đơn vị quy đổi của cùng SKU. Kiểm tra đủ tồn tại mốc ghi nhận xuất thực tế, không chỉ tại lúc tìm hàng hay khi mở tab. Cảnh báo UI không thay kiểm tra server; nếu thiếu tồn phải từ chối ghi nhận xuất, không phát sinh biến động dở dang. Thiết kế đề xuất để đáp ứng quyết định: atomic check-and-post, khóa hoặc kiểm soát phiên bản phù hợp, idempotency theo sự kiện. Cơ chế kỹ thuật cụ thể chưa chọn.
- Tại shop: ghi xuất đúng mốc hóa đơn hợp lệ theo INV. Giao hàng: ghi xuất khi **Đã lấy hàng** theo DEL-D54; không xuất khi tạo hóa đơn giao hàng/vận đơn, không xuất lại khi giao thành công. Nếu thiếu hàng tại mốc xuất, không chuyển sang trạng thái ghi nhận xuất thành công. Không tự tạo cơ chế giữ hàng mới. Đặt hàng không tác động kho/cost/thẻ kho; cảnh báo đặt vượt tồn vẫn hợp lệ.
- Nhập hàng: tăng theo đơn vị cơ bản, WAC khi đủ dữ liệu. Tồn âm lịch sử vẫn hiển thị đúng dấu, cảnh báo; không tự sửa thành 0, không tự bỏ chặn BR-IMP2-24 trước khi chốt đường phục hồi và giá vốn. Cấm tạo tồn âm mới không tự giải quyết dữ liệu âm đã tồn tại. Kiểm kho theo quy tắc nguồn; phiếu cân bằng không hủy trong MVP. Trả hàng nhập chặn vượt tồn. Trả bán chỉ nhập lượng thực nhận đủ điều kiện đã xuất, không trùng chuyển hoàn.
- Ví dụ tồn 2, bán 3: chặn xuất, tồn vẫn 2; hai giao dịch đồng thời mỗi giao dịch xuất 2 với tồn 2: tối đa một giao dịch thành công. Đặt 3 khi tồn 2: có thể lập phiếu đặt, lúc chuyển hóa đơn vẫn kiểm tra đủ tồn tại mốc xuất.

### 3.2 Tiền, trả hàng và vận đơn

- Tiền nhận từ khách, chi NCC, thu/chi công nợ, cọc và COD phải truy về một sự kiện tiền thực có ID duy nhất; allocation là liên kết riêng, không sinh phiếu thu/chi trùng. Ghi nhận lại hoặc retry không làm tăng tiền; khoản không phân bổ không tự là doanh thu. Không ghi nhận tiền theo giá trị dự kiến. Tiền ngoài hệ thống không tự được xác minh hay hoàn bằng rollback nội bộ.
- Trả theo hóa đơn hoàn tất: cap số lượng lũy kế theo dòng bán nguồn và phần đủ điều kiện còn trả. Nhận hàng và hoàn tiền tách sự kiện; hàng đủ điều kiện thực nhận mới nhập kho, sử dụng cost lịch sử; giảm nợ chưa thu theo rule gốc, hoàn tiền thực tế mới chi quỹ. Không tự bật RET-002 cho đến khi hợp đồng sự kiện, allocation, phí, cost, rollback và kiểm thử hoàn tất. Hàng đổi chỉ bật sau khi chốt chứng từ trả + bán thay thế, bù trừ và lỗi một vế. Trả nhanh giữ Pending.
- COD dự kiến không phải tiền thực nhận; giao thành công không tự thu COD. Nhân viên được cấp quyền xác nhận thực nhận, ghi nguồn và thời gian, chống thu trùng. Nếu đã cọc hoặc thu trước thì không thu lại phần đó; cách phân bổ phí/partial/custody Pending. Chuyển hoàn chỉ nhập phần thực nhận đủ điều kiện từng xuất, không trùng trả hàng; không tự hoàn tiền.
- Hủy: phiếu tạm và các thao tác đã có rule đầy đủ được phép theo quyền. Posted facts không bị xóa; nghiệp vụ đảo kho/công nợ/quỹ cần hợp đồng riêng và audit. Không suy ra rằng mọi nút Hủy quan sát trong KiotViet đã được phép bật.

### 3.3 Báo cáo, công nợ và dữ liệu lịch sử

- Dashboard/Cuối ngày dùng basis thực thu mặc định theo BR-REV; Báo cáo Bán hàng hỗ trợ hai basis đã duyệt; Hàng hóa/Khách hàng/Nhân viên dùng giá trị giao dịch theo quy tắc nguồn. Gắn tên basis trên UI và export. Tiền thu thực tế không bằng tổng bán; báo cáo NCC theo giá trị nhập/trả, không đồng nhất chi tiền. Không ghép cost lịch sử theo ngày xuất với doanh thu thực thu khác kỳ để tính lợi nhuận. Chỉ đối soát cùng kỳ, basis, scope và quyền; chưa tự quyết cutoff.
- Giá bán, giá nhập, cost, hệ số quy đổi, giảm giá và thông tin giao dịch lịch sử được snapshot theo hợp đồng nguồn; không hồi tố khi sửa danh mục/bảng giá. Tổng phân bổ phải bằng giá trị nguồn; không nhân đôi theo dòng hoặc đơn vị. Precision, tie-break và số dư làm tròn là Pending thiết kế.
- Ledger công nợ có dấu và allocation tới chứng từ riêng; điều chỉnh tổng không tự sửa chi tiết hóa đơn, không tạo dòng tiền. Không tự thu/chi khi đổi trạng thái, không tự bù trừ khi chưa có hợp đồng. Cách xử lý số dư âm, credit chưa phân bổ, cutoff, đối soát chi tiết Pending theo nguồn.

### 3.4 Phạm vi giao diện và quyền

- Kênh bán bị loại khỏi mọi màn hình tạo/sửa/xem/lọc/cột, dropdown, cấu hình, báo cáo, in/xuất và yêu cầu dữ liệu mới. Không khôi phục bằng tên khác. Chưa quyết migration dữ liệu lịch sử; không xóa cột hoặc dữ liệu cũ một cách tự động. INV2-D14–16/D84 và phần giữ ngoại lệ Kênh bán ở INV create hết hiệu lực đối với thiết kế Mya; ảnh tham khảo vẫn nguyên.
- Admin quản trị; Staff được cấp quyền chi tiết. Tách xem giá vốn/lợi nhuận/doanh thu/công nợ, thu/chi/hủy, export và drilldown. Quyền kiểm tại server, deny-by-default; không chỉ ẩn nút. Người tạo từ phiên xác thực; không tự cấp quyền. Ma trận action × state × field × scope × endpoint, Last Admin, session/recovery/MFA, audit và test còn phải chốt; không khẳng định triển khai.

## 4. Chỉ mục nguồn hiện hành

| Phạm vi | Quy tắc nguồn | Override |
|---|---|---|
| Inventory/Product/Stocktake | inventory-rules, product-rules, stocktake-rules | SFB-01,07 |
| Pricing | pricing-rules | SFB-07,08; bỏ nhóm khách theo quyết định CUS trước |
| Purchase/Supplier | purchase-receipt-create/list-rules, purchase-return-rules, supplier-rules | SFB-01,03,05,07 |
| Booking/POS | booking-rules, invoice-create/list-rules | SFB-01,03,05,08 |
| Return | sales-return-rules, SCR-ORD-RET-002 | SFB-02,03,05,07 |
| Shipment/Delivery | shipment-rules, delivery-rules | SFB-01,04,05 |
| Customer/Cashbook | customer-rules, cashbook-rules | SFB-03,05,07 |
| Employee | employee-rules | SFB-09 |
| Dashboard/Reports | revenue-rules, report-*-rules | SFB-06,07,08,09 |

Xem [danh mục đối chiếu file](System_Override_Index_v1.0.md). Nội dung lịch sử chưa được xóa khỏi từng tài liệu; banner điều hướng ưu tiên baseline này. Không áp dụng override đối với số liệu quan sát ảnh.

## 5. Điều kiện chưa đóng (không phải câu hỏi đã xác nhận lại)

| Gate | Trạng thái | Cần hoàn thành trước khi bật |
|---|---|---|
| G01 – Inventory | Pending implementation contract | Kiểm tra đồng thời, rollback, mốc xuất, phục hồi tồn âm cũ và cost |
| G02 – Return | Pending functional detail | RET-002, receipt/refund, cap lũy kế, cost lịch sử, hàng đổi |
| G03 – Payment | Pending integration | ID sự kiện, allocation/cọc/partial, cutoff, giao dịch ngoài |
| G04 – COD | Pending integration | Custody, phí, partial, chuyển hoàn thiếu/hỏng và đảo tiền |
| G05 – Cancel/reversal | Pending functional detail | Ma trận theo trạng thái và chứng từ, audit và hiệu lực kỳ |
| G06 – RBAC | Pending security design | Ma trận quyền chi tiết, enforcement, session và test |
| G07 – Reporting | Pending contract | Mốc hiệu lực và cutoff; cùng basis, số liệu nguồn, quyền |
| G08 – Precision/debt | Pending contract | UOM precision, allocation, rounding, credit, reconciliation |
| G09 – Scope cleanup | Pending implementation | Không Kênh bán toàn hệ thống; xử lý tương thích dữ liệu cũ |
| G10 – Reference UI | Pending evidence | Giữ toàn bộ mục ảnh thiếu, không yêu cầu thao tác dữ liệu thật |

Không đóng dependency cũ chỉ vì quyết định cấp hệ thống đã chốt. Xem [pending lịch sử](pending/System_Pending_Register_v1.0.md) và [dependency hiện hành](../07-management/dependency-register.md).

## 6. Acceptance criteria cấp hệ thống (đặc tả, chưa chạy)

Xem [ca nghiệm thu hệ thống](../06-testing/system-acceptance-v1.0.md). Các AC/TC cũ cho phép bán âm hoặc giữ Kênh bán tại POS bị thay thế trong phần mâu thuẫn; các AC/TC độc lập khác giữ nguyên. Không có bằng chứng chạy ứng dụng, kiểm thử DB/API hay UAT.

## 7. Bước tiếp theo

Technical Design: chốt hợp đồng giao dịch, ERD/ledger, state machine, RBAC và các gate G01–G08 trước khi bật ghi dữ liệu thật. Sau đó UI/UX, lập trình, test/UAT và deployment. Có thể prototype chỉ đọc trước. Không coi xác nhận 10 quyết định là phê duyệt tất cả chi tiết kỹ thuật chưa nêu.
