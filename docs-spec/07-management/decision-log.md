# Nhật ký quyết định hệ thống

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](settings-decision-trace-v1.8.md) · [Pending hiện hành](pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

## Dashboard

| Phạm vi | Quyết định v1.0 |
|---|---|
| Doanh thu | Ghi nhận từng khoản thanh toán đủ điều kiện. So sánh toàn bộ hôm qua và cùng kỳ tháng trước |
| Tồn kho | Bổ sung tổng quan và cảnh báo dưới kết quả bán hàng. Ngưỡng SKU mặc định 5 |
| Xếp hạng | Dùng SKU/phân loại và cho phép nhóm Khách lẻ trong Top 10 khách |
| Hoạt động | Tối đa 18, cập nhật tự động. Nhắm tới 14 mục ban đầu trên Desktop chuẩn |
| Giao diện | Hỗ trợ Desktop, Tablet và Mobile. Loại QR ting ting |
| Phân quyền | Kiểm tra tại trang, khu vực và module đích |

Xem [các mục chờ chốt](dependency-register.md).

## Hàng hóa

| Mã | Nội dung |
| --- | --- |
| DEC-GOODS-001 | Menu cha không có trang riêng |
| DEC-GOODS-002 | Giữ danh sách hàng hóa |
| DEC-GOODS-003 | Giữ thiết lập giá |
| DEC-GOODS-004 | Giữ kiểm kho |
| DEC-GOODS-005 | Loại xuất dùng nội bộ |
| DEC-GOODS-006 | Loại xuất hủy |

## Kiểm kho — hai vòng xác nhận

| Mã | Nội dung |
| --- | --- |
| DEC-IC-001 | Chi tiết mở inline |
| DEC-IC-002 | Cấu hình cột |
| DEC-IC-003 | Hai loại xuất file |
| DEC-IC-004 | Ngày tạo mới nhất trước |
| DEC-IC-005 | Sao đánh dấu quan trọng |
| DEC-IC-006 | Checkbox xuất phiếu chọn |
| DEC-IC-007 | 5 kỳ + tùy chỉnh |
| DEC-IC-008 | Bỏ mọi trạng thái = tất cả |
| DEC-IC-009 | Chọn nhiều người tạo |
| DEC-IC-010 | 20 mặc định, 10/20/50/100 |
| DEC-IC-011 | Một phiếu mở |
| DEC-IC-012 | Click SKU mở hàng hóa |
| DEC-IC-013 | Tổng chênh lệch ròng (cập nhật IC-DEC-21) |
| DEC-IC-014 | Tiền theo giá vốn cân bằng |
| DEC-IC-015 | Cấm hủy BALANCED trong baseline (IC-DEC-24) |
| DEC-IC-016 | Sao chép SKU và lấy tồn hiện tại, nhập lại |
| DEC-IC-017 | BALANCED chỉ sửa ghi chú |
| DEC-IC-018 | Điều chỉnh tồn có chứng từ |
| DEC-IC-019 | Cấu hình riêng tài khoản |
| DEC-IC-020 | Mã phiếu có thể ẩn |
| DEC-IC-021 | Xuất phiếu chọn hoặc toàn bộ lọc |
| DEC-IC-022 | Mẫu theo quyền, độc lập cột |
| DEC-IC-023 | XLSX và CSV |
| DEC-IC-024 | Tách quyền |
| DEC-IC-025 | Bỏ bánh răng và ? nếu không cần |
| DEC-IC-026 | Pending icon tìm kiếm |
| DEC-IC-027 | Giữ in, mẫu sau |
| DEC-IC-028 | Responsive 3 thiết bị |
| DEC-IC-029 | Sao riêng tài khoản |
| DEC-IC-030 | Sao tiêu đề lọc quan trọng |
| DEC-IC-031 | Giữ lựa chọn qua trang |
| DEC-IC-032 | Đổi lọc xóa lựa chọn |
| DEC-IC-033 | Giữ ít nhất một cột |
| DEC-IC-034 | Khôi phục mặc định |
| DEC-IC-035 | Nhân viên ngừng hoạt động vẫn lọc |
| DEC-IC-036 | Ma trận trạng thái, cấm hủy BALANCED trong baseline |
| DEC-IC-037 | Không sao chép ghi chú |
| DEC-IC-038 | Chỉ tạo bản ghi khi lưu/hoàn thành |
| DEC-IC-039 | Cảnh báo SKU ngừng kinh doanh |
| DEC-IC-040 | Snapshot |
| DEC-IC-041 | Audit ghi chú |
| DEC-IC-042 | Điều chỉnh trực tiếp sinh BALANCED khi đủ quyền |
| DEC-IC-043 | Tồn không đổi không sinh phiếu |
| DEC-IC-044 | Tồn đầu có chứng từ |
| DEC-IC-045 | Giao dịch nguyên tử |
| DEC-IC-046 | Một ACT chính |
| DEC-IC-047 | Giá vốn tạm tính/chốt cân bằng |
| DEC-IC-048 | Chọn loại rồi định dạng |
| DEC-IC-049 | Pending mẫu xuất |
| DEC-IC-050 | Xuất chi tiết phiếu hiện tại |
| DEC-IC-051 | Pending RBAC codes |
| DEC-IC-052 | Giữ lọc và trang khi quay lại |


## Lập phiếu kiểm kho — IC-DEC-01–25

18 quyết định vòng 1 (01–04, 06–18, 20), 05 và 19 chuyển tiếp; 5 quyết định vòng 2 (21–25) đều đồng ý. Bảng đầy đủ tại [SCR-IC-002](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md). 21: tổng ròng; 22: giá trị ròng theo giá vốn; 23: import XLSX; 24: cấm hủy BALANCED; 25: Functional Baseline v1.0, chưa production-ready. Không coi các chi tiết kỹ thuật bổ sung là quyết định UI của người dùng.


## Danh sách hàng hóa

PRD-DEC-01–66 (64 CONFIRMED, 52–53 Pending): xem [nguồn chuẩn](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) mục 10, 12, 17. Quyết định 66 hoãn bật các chức năng chưa đủ thông tin.

## Thiết lập giá

D01–D55 đã xác nhận; D54 là quyết định hoãn hành vi quản lý bảng, xem [SCR-PRICE-001](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) mục 4 và 11. Namespace D01–D55 thuộc riêng Pricing; không trùng quyết định module khác. D12 Enter/blur và D34 chọn bảng hợp lệ đã chốt, không đánh dấu lại Pending.

## Nhà cung cấp — 02/12/2026

SUP-D01–62 (namespace quản lý; trong [nhật ký NCC](supplier-decisions-dependencies.md) dùng D01–62): đã xác nhận, gồm quyết định giữ Pending. D36 thay D10, D37 thay phần đổi trang của D05; D38–62 chốt logic công nợ, nhóm, import, số liệu. Không đổi quyết định Hàng hóa hoặc tự chốt nghiệp vụ module nguồn.

## Nhập hàng — 02/12/2026

IMP-D01–46 đã xác nhận, gồm quyết định hoãn (11,31,32,37,45; 46 giữ scope in, mẫu hoãn). Bảng đầy đủ tại [SCR-PUR-IMP-001](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md). 9 ảnh chỉ phạm vi danh sách/inline; thiếu ảnh giữ Pending. IMP-002 được chốt sau đó tại mục kế tiếp.

## Lập phiếu nhập hàng — 02/12/2026

IMP2-D01–42: **đã xác nhận toàn bộ**, xem [spec](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md). Người dùng đã xác nhận cả 42 đề xuất, gồm hoãn các ảnh, chi phí/thuế/hậu kiểm. D39 bổ sung nguồn danh sách; không thay IMP-D01–46 đã chốt. Các chi tiết kỹ thuật và triển khai còn mở.

## Trả hàng nhập — 02/12/2026

RET-D01–68 được người dùng xác nhận toàn bộ, gồm quyết định Pending. Bảng đầy đủ tại [BR-RET](../04-business-rules/purchase-return-rules.md). D17–22 thay đổi layout tham chiếu để bắt buộc nguồn; D36–50 tách giá trị trả và giá vốn, cấn nợ và hoàn tiền; D65–66 giữ điều khiển chưa rõ Pending. Không xác nhận hành vi thực tế KiotViet.


## Hóa đơn — 02/12/2026

INV-D01–60 đã xác nhận toàn bộ, bao gồm quyết định hoãn. Chi tiết [SCR-ORD-INV-001](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md). Không xóa dữ liệu đối tác giao hàng chỉ vì loại menu/cột/lọc; Đặt hàng vẫn trong scope.


## Tạo hóa đơn — 02/12/2026

INV2-D01–42 đã được xác nhận toàn bộ (bao gồm các quyết định hoãn). [Bảng đầy đủ](../04-business-rules/invoice-create-rules.md). D16 giữ Kênh bán trên create, không đổi INV-D28/40. D33–36 đối tác không chức năng; vẫn giữ scope giao hàng nội bộ. Bán nhanh/thường chưa chốt.

## 02/12/2026 — Bán thường và phạm vi tab Hóa đơn

INV2-D43–79 xác nhận toàn bộ; D49 làm rõ D07. INV-D44–46 được thay thế bởi yêu cầu loại hai tab tài chính khỏi UI; dữ liệu và audit giữ nguyên. REM-ORD-002/003 đóng. Đặt hàng Pending. [Quyết định tạo hóa đơn](../04-business-rules/invoice-create-rules.md).

## 03/12/2026 — Bán nhanh và hợp đồng chung

INV2-D80–131 xác nhận toàn bộ, 131/131 tổng; thay phần mở ở D09,32,40,42,65,78–79 trong phạm vi đã nêu; không xác nhận hành vi KiotViet chưa có ảnh. [Bảng quyết định](../04-business-rules/invoice-create-rules.md).

## 03/12/2026 — Đặt hàng

BOOK-D01–63 xác nhận toàn bộ (gồm các quyết định hoãn). [Bảng đầy đủ](../04-business-rules/booking-rules.md). BOOK-D43–45 thay quy tắc giữ hàng/khả dụng INV2-D93/94 và AC-INV2-35; tiền cọc không tạo thu/ghi doanh thu hai lần. REM-ORD-001 đã phân tích danh sách, còn tạo/xử lý. D26 giữ Lịch sử thanh toán của Đặt hàng, không thay scope hai tab Hóa đơn.

## 03/12/2026 — Đặt hàng vòng 2
BOOK-D64–115 xác nhận cả 52; tổng 115. BOOK-002/003 baseline giới hạn; D54/55 đã có nguồn ảnh. Không thu/tính doanh thu trùng tiền cọc; không ghi kho trước hóa đơn; giữ hai tab Đặt hàng. Các giải thích kỹ thuật về dữ liệu nguồn, số tiền đưa, lưu trước chuyển và khóa cạnh tranh không phải phê duyệt thêm nghiệp vụ. [Quyết định](../04-business-rules/booking-rules.md) · [Final Review](booking-final-review-v1.0.md).

## Trả hàng bán — RET-001 (04/12/2026)

77 quyết định xác nhận; các quyết định hoãn không bật chức năng. ID SRET-D tránh nhầm với Trả hàng nhập.

| ID | Nội dung | Quyết định | Trạng thái |
|---|---|---|---|
| SRET-D01 | Phân chia đặc tả | RET-001 danh sách/chi tiết; RET-002 tạo phiếu, chờ ảnh. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D02 | Sắp xếp | Ngày tạo giảm dần; thứ tự phụ ổn định là đề xuất kỹ thuật. | Xác nhận |
| SRET-D03 | Phân trang | 20 mặc định; 10/20/50/100. | Xác nhận |
| SRET-D04 | Sao cá nhân | Đánh dấu lưu riêng tài khoản. | Xác nhận |
| SRET-D05 | Sao tiêu đề | Lọc các phiếu đã đánh dấu của chính tài khoản. | Xác nhận |
| SRET-D06 | Checkbox | Chỉ xuất dữ liệu; không hủy hàng loạt. | Xác nhận |
| SRET-D07 | Selection | Giữ qua trang, xóa khi đổi tìm kiếm hoặc bộ lọc. | Xác nhận |
| SRET-D08 | Inline | Chỉ một phiếu mở tại một thời điểm. | Xác nhận |
| SRET-D09 | Cột | Lưu theo tài khoản, ít nhất một cột, có khôi phục mặc định. | Xác nhận |
| SRET-D10 | Cột ngoài phạm vi | Bỏ Chi nhánh và Kênh bán. | Xác nhận |
| SRET-D11 | Hàng tổng | Toàn tập kết quả lọc, không cộng phiếu hủy vào số liệu tài chính; phân biệt giá trị phiếu và thực chi. | Xác nhận |
| SRET-D12 | Gear/help | Pending, không bật nghiệp vụ chưa biết. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D13 | Loại trả | Ghi nhận bốn loại tham chiếu: Theo hóa đơn, Trả nhanh, Chuyển hoàn, Hoàn tiền. | Xác nhận |
| SRET-D14 | Trả theo hóa đơn | Ưu tiên luồng có hóa đơn gốc. | Xác nhận |
| SRET-D15 | Trả nhanh | Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D16 | Chuyển hoàn | Chờ Quản lý giao hàng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D17 | Hoàn tiền riêng | Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D18 | Trạng thái | Đang xử lý, Đã trả, Đã hủy. | Xác nhận |
| SRET-D19 | Trạng thái mặc định | Đang xử lý và Đã trả. | Xác nhận |
| SRET-D20 | Loại trả mặc định | Tất cả loại được hỗ trợ. | Xác nhận |
| SRET-D21 | Bỏ hết checkbox | Không giới hạn theo nhóm tương ứng. | Xác nhận |
| SRET-D22 | Trạng thái giao hàng | Tái sử dụng cây của Hóa đơn; nguồn trạng thái trả Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D23 | Đối tác giao hàng | Bỏ bộ lọc, không triển khai đối tác. | Xác nhận |
| SRET-D24 | Kênh bán | Bỏ bộ lọc. | Xác nhận |
| SRET-D25 | Ngày | Tháng này; lọc theo ngày trả, dùng bộ lọc ngày chung. | Xác nhận |
| SRET-D26 | Nhân viên | Người tạo và Người nhận trả độc lập, chọn nhiều. | Xác nhận |
| SRET-D27 | Nhân viên nghỉ | Giữ trong bộ lọc lịch sử, phân biệt bằng nhãn. | Xác nhận |
| SRET-D28 | Loại thu khác | Giữ đặc tả; nguồn và công thức Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D29 | Tìm nhanh | Theo mã phiếu trả. | Xác nhận |
| SRET-D30 | Tìm nâng cao | Tám trường như ảnh; nguồn vận đơn còn phụ thuộc. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D31 | Tìm kiếm | Dùng chung Hóa đơn/Đặt hàng, AND giữa trường, OR trong trường mã/tên/điện thoại, không dấu và không phân biệt hoa thường. | Xác nhận |
| SRET-D32 | Thu gọn | Giữ điều kiện đã nhập. | Xác nhận |
| SRET-D33 | Tab | Thông tin và Lịch sử thanh toán; khác Hóa đơn. | Xác nhận |
| SRET-D34 | Chi tiết ngoài scope | Bỏ Chi nhánh và Kênh bán. | Xác nhận |
| SRET-D35 | Người tạo | Không sửa. | Xác nhận |
| SRET-D36 | Người nhận trả | Chỉ sửa theo quyền và trạng thái. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D37 | Ngày trả | Quy tắc sửa chờ RET-002. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D38 | Mã hóa đơn | Mở hóa đơn gốc nếu đủ quyền. | Xác nhận |
| SRET-D39 | Mã phiếu chi | Mở chứng từ nếu đủ quyền. | Xác nhận |
| SRET-D40 | Khách hàng/hàng | Mở đối tượng dùng chung nếu đủ quyền. | Xác nhận |
| SRET-D41 | Bảng giá | Snapshot lịch sử, không tái tính. | Xác nhận |
| SRET-D42 | Bảng dòng trả | Giữ cột ảnh; công thức Giá nhập lại Pending; không đồng nhất với cost. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D43 | Ghi chú | Chỉ sửa có quyền và audit. | Xác nhận |
| SRET-D44 | Lịch sử thanh toán | Chỉ đọc, không sửa trực tiếp chứng từ. | Xác nhận |
| SRET-D45 | Trạng thái thanh toán | Độc lập trạng thái nhận/trả hàng. | Xác nhận |
| SRET-D46 | Hóa đơn nguồn | Bắt buộc cho luồng Theo hóa đơn. | Xác nhận |
| SRET-D47 | Trả nhiều lần | Cho phép trả từng phần theo dòng nguồn, lũy kế. | Xác nhận |
| SRET-D48 | Giới hạn | Không vượt lượng bán hợp lệ trừ lượng đã trả. | Xác nhận |
| SRET-D49 | Đơn vị | Giữ đơn vị và hệ số quy đổi lịch sử. | Xác nhận |
| SRET-D50 | Giá trị trả | Giá bán ròng gốc sau phân bổ giảm giá. | Xác nhận |
| SRET-D51 | Làm tròn | Phân bổ lũy kế; xử lý phần dư ở lần trả cuối. | Xác nhận |
| SRET-D52 | Giá hiện tại | Không dùng để tự tính giá trị trả. | Xác nhận |
| SRET-D53 | Hàng giá 0 | Cho phép nếu hợp lệ, giá trị trả 0. | Xác nhận |
| SRET-D54 | Chờ nhận hàng | Không tăng tồn khi đang lập/yêu cầu trả, chưa nhận. | Xác nhận |
| SRET-D55 | Nhập lại | Chỉ khi thực nhận, đủ điều kiện nhập lại và từng xuất kho. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D56 | Hàng lỗi/hỏng/đã sử dụng | Không tự nhập vào tồn có thể bán; xử lý riêng Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D57 | Giá vốn | Lấy giá vốn lịch sử thực tế khi xuất bán của lượng nhập lại. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D58 | Bình quân | Inventory cập nhật bình quân, không sửa lịch sử cost. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D59 | Giá bán/nhập cuối | Không thay đổi vì khách trả hàng. | Xác nhận |
| SRET-D60 | Cấn trừ | Ưu tiên công nợ còn lại của chính hóa đơn gốc. | Xác nhận |
| SRET-D61 | Hoàn tiền | Phần còn lại sau cấn trừ. | Xác nhận |
| SRET-D62 | Phương thức hoàn | Tiền mặt/chuyển khoản. | Xác nhận |
| SRET-D63 | Giới hạn hoàn | Không vượt nghĩa vụ hoàn hợp lệ và tiền thực nhận còn có thể hoàn. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D64 | Phiếu chi | Chỉ khi hoàn tiền thực tế. | Xác nhận |
| SRET-D65 | Chưa hoàn | Theo dõi riêng nghĩa vụ còn phải trả khách. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D66 | Dashboard | Giảm doanh thu theo khoản hoàn tiền thực tế đủ điều kiện, theo baseline tiền thực thu. | Xác nhận |
| SRET-D67 | Cấn trừ và doanh thu | Không phải thực chi; không giảm doanh thu tiền thực thu trùng lần nữa. | Xác nhận |
| SRET-D68 | Phí/VAT/thu khác | Công thức chi tiết Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D69 | Phí vận chuyển/COD | Không tự hoàn toàn bộ; chờ giao hàng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D70 | Nhất quán | Chống nhập kho trùng, trả vượt lượng và hoàn tiền trùng. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D71 | + Trả hàng | Chờ ảnh màn tạo phiếu. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D72 | Hủy | Hủy phiếu đã hoàn thành Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D73 | Sao chép | Tạo phiếu mới, kiểm lại lượng còn trả được, không sao chép tài chính. | Xác nhận |
| SRET-D74 | Lưu | Chỉ trường được phép sửa. | Xác nhận |
| SRET-D75 | Xuất file | Excel/CSV, theo lựa chọn hoặc toàn tập lọc. | Xác nhận |
| SRET-D76 | In | Giữ; mẫu chi tiết Pending. | Xác nhận; còn phụ thuộc/Pending theo nội dung |
| SRET-D77 | Phân quyền | Tách xem, tạo, sửa, nhận hàng, hoàn tiền, hủy, xem giá vốn. | Xác nhận; còn phụ thuộc/Pending theo nội dung |

[Spec RET-001](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md)

## RET-002 — các xác nhận bổ sung trực tiếp (04/12/2026)

Không phải vòng duyệt 77+; giữ nguyên SRET-D01–77. Mã OBS-C dùng để trace nguồn xác nhận, không đánh số tiếp D khi chưa có vòng đề xuất.

| ID | Nội dung xác nhận | Nguồn |
|---|---|---|
| RET2-C01 | + Trả hàng mở popup chọn hóa đơn, chọn nguồn mở màn trả | Mô tả ảnh 1–2 |
| RET2-C02 | Chọn số lượng từng sản phẩm, giới hạn số lượng mua; kế thừa cap còn được trả D48 | Mô tả ảnh 3–4 |
| RET2-C03 | Có thể thêm sản phẩm phần hàng đổi F7 | Mô tả ảnh 5; không duyệt hợp đồng hạch toán |
| RET2-C04 | Nhấn trả hàng mở print preview; Print/Cancel đều đã hoàn tất phiếu | Mô tả ảnh 6 và trả lời câu 1 |
| RET2-C05 | Trả nhanh giữ Pending | Trả lời câu 2 |
| RET2-C06 | Ảnh 5 và 6 là hai giao dịch khác nhau; ảnh 6 chỉ minh họa chức năng in. Đóng vấn đề đối chiếu ảnh, không duyệt thêm hợp đồng hạch toán hàng đổi. | Người dùng đính chính trực tiếp 04/12/2026 |

[RET-002](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md).

## Vận đơn — 04/12/2026

Người dùng xác nhận toàn bộ 83 đề xuất; các quyết định ghi Pending vẫn giữ hoãn.

| ID | Nội dung | Quyết định đã xác nhận |
|---|---|---|
| SHIP-D01 | Phạm vi | Vận đơn phục vụ tự giao hàng nội bộ shop. |
| SHIP-D02 | Đối tác | Không tích hợp hãng vận chuyển. |
| SHIP-D03 | Chi nhánh | Loại bỏ vì chỉ có một cửa hàng. |
| SHIP-D04 | Tạo vận đơn | Tự sinh từ hóa đơn giao hàng được ghi nhận thành công. |
| SHIP-D05 | Bán tại shop | Không sinh vận đơn. |
| SHIP-D06 | Mã vận đơn | Tự sinh mã nội bộ duy nhất. |
| SHIP-D07 | Số vận đơn | Một vận đơn giao đi trên một hóa đơn giai đoạn đầu; tách nhiều Pending. |
| SHIP-D08 | Sắp xếp | Mới nhất theo thời gian tạo. |
| SHIP-D09 | Phân trang | Mặc định 20; 10/20/50/100. |
| SHIP-D10 | Checkbox | Chọn nhiều để xuất file. |
| SHIP-D11 | Selection | Giữ qua các trang, xóa khi đổi bộ lọc hoặc tab. |
| SHIP-D12 | Chi tiết inline | Chỉ mở một vận đơn tại một thời điểm. |
| SHIP-D13 | Empty | Hiện không tìm thấy kết quả. |
| SHIP-D14 | Xuất file | Excel/CSV theo lựa chọn hoặc kết quả lọc. |
| SHIP-D15 | Thời gian tạo | Mặc định tháng này. |
| SHIP-D16 | Thời gian hoàn thành | Mặc định toàn thời gian. |
| SHIP-D17 | Bộ lọc ngày | Tái sử dụng bộ lọc thời gian chung. |
| SHIP-D18 | Trạng thái in | Đã in, Chưa in. |
| SHIP-D19 | Bên trả phí | Người nhận, Người gửi. |
| SHIP-D20 | Thu hộ tiền | Có COD, Không COD. |
| SHIP-D21 | Người tạo | Chọn nhiều nhân viên. |
| SHIP-D22 | Nhân viên ngừng hoạt động | Vẫn có trong bộ lọc lịch sử. |
| SHIP-D23 | Khu vực | Dùng chung dữ liệu địa chỉ. |
| SHIP-D24 | Đối tác giao hàng | Loại bỏ bộ lọc. |
| SHIP-D25 | Khai giá, bảo hiểm | Loại bỏ. |
| SHIP-D26 | Đối soát nhanh | Loại bỏ. |
| SHIP-D27 | Đối soát COD nội bộ | Pending Quản lý giao hàng và Sổ quỹ. |
| SHIP-D28 | Checkbox rỗng | Không giới hạn nhóm tương ứng. |
| SHIP-D29 | Tìm nhanh | Theo mã vận đơn. |
| SHIP-D30 | Tìm nâng cao | Mã vận đơn, tên hoặc điện thoại người nhận, mã hóa đơn, ghi chú giao hàng. |
| SHIP-D31 | Mã đối soát | Pending. |
| SHIP-D32 | Quy tắc tìm | Kế thừa Hóa đơn. |
| SHIP-D33 | Tab mặc định | Tất cả. |
| SHIP-D34 | Đếm tab | Theo bộ lọc hiện tại, độc lập trang phân trang. |
| SHIP-D35 | Khác | Chứa trạng thái không hiện trực tiếp. |
| SHIP-D36 | Nguồn trạng thái | Dùng chung với Hóa đơn và Quản lý giao hàng. |
| SHIP-D37 | Vòng đời | Chờ Quản lý giao hàng chốt đầy đủ. |
| SHIP-D38 | Cài đặt hiển thị | Popup hai tab. |
| SHIP-D39 | Cài đặt cột | Giữ 15 cột phù hợp tại mục cấu hình. |
| SHIP-D40 | Lưu cấu hình | Riêng theo tài khoản. |
| SHIP-D41 | Tối thiểu | Một cột. |
| SHIP-D42 | Bỏ qua | Không áp dụng thay đổi. |
| SHIP-D43 | Khôi phục | Cho phép về mặc định. |
| SHIP-D44 | Cài đặt tab | Pending giao diện và hành vi. |
| SHIP-D45 | Tab chi tiết | Thông tin và Lịch sử giao hàng. |
| SHIP-D46 | Người nhận | Snapshot từ hóa đơn khi tạo vận đơn. |
| SHIP-D47 | Sửa người nhận | Theo trạng thái và quyền. |
| SHIP-D48 | Sửa địa chỉ | Không tự cập nhật hồ sơ khách hàng. |
| SHIP-D49 | Mã hóa đơn | Mở hóa đơn nếu có quyền. |
| SHIP-D50 | Khách hàng | Mở hồ sơ nếu có quyền. |
| SHIP-D51 | Hàng hóa và giá trị | Chỉ đọc. |
| SHIP-D52 | Ghi chú hóa đơn | Chỉ đọc, sửa tại Hóa đơn. |
| SHIP-D53 | Mã vận đơn | Không sửa sau khi sinh. |
| SHIP-D54 | Người tạo, thời gian tạo | Không chỉnh sửa. |
| SHIP-D55 | Số kiện | Kế thừa dữ liệu đóng gói từ hóa đơn. |
| SHIP-D56 | Trọng lượng, kích thước | Giữ để hỗ trợ giao nội bộ. |
| SHIP-D57 | Trọng lượng quy đổi | Loại bỏ. |
| SHIP-D58 | Người giao | Chọn nhân viên giao hàng nội bộ. |
| SHIP-D59 | Dịch vụ vận chuyển | Loại bỏ. |
| SHIP-D60 | Ghi chú giao hàng | Sửa theo quyền. |
| SHIP-D61 | Lưu | Chỉ cập nhật dữ liệu hợp lệ, có audit. |
| SHIP-D62 | In | In hoặc in lại; mẫu in Pending. |
| SHIP-D63 | Trạng thái in | Cách xác nhận in thành công Pending; mở cửa sổ in không đồng nghĩa đã in. |
| SHIP-D64 | COD dự kiến | Từ nghĩa vụ còn phải thu của giao dịch giao hàng. |
| SHIP-D65 | Tiền trả trước | Không thu trùng. |
| SHIP-D66 | Trạng thái COD | Độc lập trạng thái giao hàng. |
| SHIP-D67 | Phí giao hàng | Lưu riêng giá trị hàng hóa. |
| SHIP-D68 | Bên chịu phí | Người gửi hoặc người nhận. |
| SHIP-D69 | Phí trả đối tác | Loại bỏ. |
| SHIP-D70 | Giao thành công | Không tự xác nhận COD đã thu. |
| SHIP-D71 | Phiếu thu COD | Chỉ ghi một lần theo sự kiện thực thu hợp lệ. |
| SHIP-D72 | Doanh thu | Kế thừa Dashboard thực thu. |
| SHIP-D73 | Tạo/sửa vận đơn | Không trực tiếp đổi tồn kho. |
| SHIP-D74 | Thời điểm xuất kho | Chờ Quản lý giao hàng, không xuất trùng hóa đơn. |
| SHIP-D75 | Chuyển hoàn | Chỉ hoàn tồn lượng đã xuất và thực nhận đủ điều kiện. |
| SHIP-D76 | Trả hàng/chuyển hoàn | Không nhập kho hoặc hoàn tiền trùng. |
| SHIP-D77 | Hủy vận đơn | Điều kiện và ảnh hưởng kho, tài chính Pending. |
| SHIP-D78 | Lịch sử | Tự ghi khi thay đổi trạng thái. |
| SHIP-D79 | Thông tin lịch sử | Thời gian, người thực hiện, trạng thái, ghi chú liên quan. |
| SHIP-D80 | Đối tác trong lịch sử | Loại bỏ. |
| SHIP-D81 | Sửa lịch sử | Không cho phép. |
| SHIP-D82 | Đồng bộ | Hóa đơn, Vận đơn, Quản lý giao hàng cùng nguồn trạng thái. |
| SHIP-D83 | Phân quyền | Tách xem, sửa, phân công, cập nhật trạng thái, xác nhận COD, in, xuất file. |

[Spec](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md)


## Quản lý giao hàng — 04/12/2026
User: “Đồng ý cả 77 đề xuất”. Giữ nguyên các quyết định hoãn.

| ID | Nội dung | Quyết định xác nhận |
|---|---|---|
| DEL-D01 | Hai màn | Tổng quan và Chi tiết đơn giao |
| DEL-D02 | Dòng tiền | Loại bỏ trang |
| DEL-D03 | Hình thức kết nối | Loại bỏ |
| DEL-D04 | Đối tác giao hàng | Loại bỏ |
| DEL-D05 | Menu phụ | Bỏ vì chỉ còn Thống kê |
| DEL-D06 | Bộ lọc | Chuyển thời gian lên đầu màn |
| DEL-D07 | Mặc định | 7 ngày qua gồm hôm nay và 6 ngày trước |
| DEL-D08 | Tùy chọn | Hôm nay, hôm qua, 7 ngày qua, tháng này, tháng trước, tùy chọn |
| DEL-D09 | Làm mới | Đổi lọc tự tải; hỗ trợ làm mới thủ công |
| DEL-D10 | Timestamp | Thời điểm tải thành công gần nhất |
| DEL-D11 | Giao thất bại | Giữ cảnh báo |
| DEL-D12 | Chờ chuyển hoàn | Giữ cảnh báo |
| DEL-D13 | Điều chỉnh cước 24h | Loại bỏ |
| DEL-D14 | Quá hạn | Giữ cảnh báo |
| DEL-D15 | Phạm vi cảnh báo | Toàn bộ đơn tồn đọng bất kể ngày tạo |
| DEL-D16 | Click cảnh báo | Mở danh sách vận đơn tương ứng |
| DEL-D17 | Giao thất bại | Đếm vận đơn có lần giao thất bại chưa xử lý, có thể trùng nhóm chờ chuyển hoàn |
| DEL-D18 | Quá hạn | Đơn chưa kết thúc vượt mốc giao dự kiến hợp lệ |
| DEL-D19 | Thiếu mốc | Không tự đánh dấu quá hạn |
| DEL-D20 | Số lượng | Đếm vận đơn, không đếm sản phẩm |
| DEL-D21 | COD | Tổng COD dự kiến, không cộng đã hủy |
| DEL-D22 | Phí | Tổng phí áp dụng, không phải phí trả đối tác |
| DEL-D23 | Biểu đồ | Doughnut |
| DEL-D24 | Chỉ số | Số lượng, COD dự kiến, phí giao hàng |
| DEL-D25 | Mặc định biểu đồ | Số lượng |
| DEL-D26 | Hover | Trạng thái, giá trị, tỷ lệ |
| DEL-D27 | Click trạng thái | Mở chi tiết trạng thái tương ứng |
| DEL-D28 | Màu | Chung với Vận đơn |
| DEL-D29 | Tổng bằng 0 | Không có dữ liệu tỷ lệ, không chia 0 |
| DEL-D30 | Bảng | Trạng thái, số lượng, COD, phí |
| DEL-D31 | COD thực tế | Thêm đã thu và còn thu khi nguồn sẵn sàng |
| DEL-D32 | Bồi hoàn/GTB | Bỏ bồi hoàn hãng; GTB Pending |
| DEL-D33 | Hàng tổng | Toàn bộ kết quả lọc |
| DEL-D34 | Xem chi tiết | Mở SCR-ORD-DEL-002 |
| DEL-D35 | Điều hướng | Giữ thời gian và trạng thái |
| DEL-D36 | Phân trang | 20 mặc định; 10/20/50/100 |
| DEL-D37 | Sắp xếp | Mới nhất theo thời gian tạo |
| DEL-D38 | Xuất Excel | Toàn bộ kết quả lọc |
| DEL-D39 | Action | Xem vận đơn |
| DEL-D40 | Vai trò | Thống kê/điều hướng, cập nhật tại Vận đơn |
| DEL-D41 | Trạng thái | 11 trạng thái quan sát và Đã hủy |
| DEL-D42 | Ban đầu | Chờ xử lý |
| DEL-D43 | Đang lấy hàng | Chuẩn bị, đóng gói |
| DEL-D44 | Đã lấy hàng | Xác nhận bàn giao hàng thực tế để vận chuyển |
| DEL-D45 | Chờ lấy lại | Cho phép quay lại Đang lấy hàng |
| DEL-D46 | Giao thất bại | Bắt buộc lý do |
| DEL-D47 | Chờ giao lại | Cho phép quay lại Đang giao hàng |
| DEL-D48 | Chuyển hoàn | Chờ chuyển hoàn → Đang chuyển hoàn → Đã chuyển hoàn; hỗ trợ Chờ chuyển hoàn lại |
| DEL-D49 | Giao thành công | Hóa đơn Hoàn thành, độc lập thanh toán |
| DEL-D50 | Đã chuyển hoàn | Hóa đơn Không giao được |
| DEL-D51 | Kết thúc | Không chuyển ngược tùy ý |
| DEL-D52 | Hủy | Chỉ xem xét hủy trực tiếp khi chưa xuất; sau xuất phải chuyển hoàn; tài chính hủy Pending |
| DEL-D53 | Lịch sử | Actor, thời gian, trước/sau, lý do |
| DEL-D54 | Xuất kho | Khi xác nhận Đã lấy hàng |
| DEL-D55 | Trước bàn giao | Hóa đơn giao hàng và vận đơn chưa trực tiếp trừ tồn |
| DEL-D56 | Vượt tồn | Kế thừa cảnh báo tồn đã chốt |
| DEL-D57 | Giá vốn xuất | Giá vốn hợp lệ tại thời điểm xuất |
| DEL-D58 | Giao thành công | Không xuất thêm |
| DEL-D59 | Giao lại | Không xuất/nhập thêm nếu hàng vẫn vận chuyển |
| DEL-D60 | Chuyển hoàn | Nhập lại khi thực nhận hàng đã xuất trước đó |
| DEL-D61 | Giá vốn hoàn | Giá vốn lịch sử lần xuất tương ứng |
| DEL-D62 | Hàng mất/hỏng | Không tự cộng tồn có thể bán; xử lý riêng Pending |
| DEL-D63 | Chống trùng RET | Không nhập lại cùng lượng hai lần |
| DEL-D64 | Nhất quán | Chống bấm lặp, xử lý đồng thời |
| DEL-D65 | COD dự kiến | Nghĩa vụ còn phải thu hợp lệ từ hóa đơn |
| DEL-D66 | COD đã thu | Chỉ thực thu xác nhận |
| DEL-D67 | COD còn thu | Nghĩa vụ sau điều chỉnh trừ khoản thực thu hợp lệ |
| DEL-D68 | Thu từng phần | Cho phép theo quy tắc thanh toán từng phần |
| DEL-D69 | Bàn giao COD | Chờ Sổ quỹ |
| DEL-D70 | Đối soát nội bộ | Pending, không tạo trang Dòng tiền |
| DEL-D71 | Phí giao | Tách khỏi giá trị hàng |
| DEL-D72 | Phí thu hộ | Không tính doanh thu bán hàng |
| DEL-D73 | Chuyển hoàn đã thu | Hoàn tiền, nợ, phí tiếp tục Pending |
| DEL-D74 | Dashboard | Chỉ thực thu đủ điều kiện, chống trùng |
| DEL-D75 | Quyền thống kê | Tách quyền xem lượng và tiền |
| DEL-D76 | Quyền xuất | Riêng, tuân thủ quyền tài chính |
| DEL-D77 | Nguồn | Hai màn cùng nguồn Vận đơn/Hóa đơn, không trạng thái riêng |

[Quy tắc hiện hành](../04-business-rules/delivery-rules.md).


## Khách hàng — 04/12/2026

[132 quyết định](customer-decisions-v1.0.md). CUS-D02–04 thay PRICE-D31 và phần nhóm trong D33; bỏ nhóm khách toàn hệ thống quản trị trong scope này. CUS-D112–114 superseded: bỏ Chiết khấu thanh toán khách và QR khách; không ảnh hưởng nghiệp vụ NCC/chiết khấu hàng/QR hóa đơn khác. D81–102 xác nhận lại.

## Nhân viên — 04/12/2026

EMP-D01–60 CONFIRMED theo [danh sách quyết định](employee-decisions-v1.0.md). D43 thay đề xuất mật khẩu 8 ký tự; password-only tối thiểu 15. Không HR/import/export nhân viên, không xóa vĩnh viễn. Quyền Staff mặc định không cấp, không hạ Admin cuối, actor/assignee tách, snapshot tên theo giao dịch. Catalog quyền chi tiết là PROPOSED, không coi là xác nhận mới.

## Sổ quỹ — 04/12/2026

CASH-D001–115 và CASH-Q01–08 CONFIRMED. [Quyết định đầy đủ](cashbook-decisions-v1.0.md). Không ví, không monthly close, multiple banks, transfer pair, actual cash posting và cap. Các ảnh thiếu Pending; không mở các nhánh tài chính nguồn chưa chốt.

## Báo cáo cuối ngày — 05/12/2026

REPORT-D001–076 và REPORT-Q01–06: CONFIRMED toàn bộ. 9 ảnh Pending. [Danh sách quyết định](report-daily-decisions-v1.0.md). Không làm Báo cáo Tài chính/Kênh bán; không bỏ dữ liệu nguồn. Chỉ chốt SCR-REPORT-001.

## Báo cáo bán hàng — 05/12/2026

RSALES-D001–100 CONFIRMED (5 + 95). [Quyết định](report-sales-decisions-v1.0.md). Bảng giá Pending, không kênh bán, banner, chart export; năm mối quan tâm. Scope không đóng dependency.

## Báo cáo đặt hàng — 05/12/2026

RBOOK-D001–100 CONFIRMED; [100 quyết định](report-booking-decisions-v1.0.md). 11 ảnh Pending; không tác động tồn kho, doanh thu, sổ quỹ.

## Báo cáo hàng hóa — 05/12/2026

RGOODS-D001–125 và PA-01–06 CONFIRMED. [Quyết định](report-goods-decisions-v1.0.md). 16 ảnh thiếu REM-REPORT-034–049 Pending; bốn mối quan tâm chỉ nguyên tắc. Không mở gate nguồn.

## Báo cáo khách hàng — 05/12/2026

RCUST-D001–115 và RCUST-PA01–06 CONFIRMED theo [decision register](report-customer-decisions-v1.0.md). UI Bán hàng chốt; ba UI còn lại Pending. Không nhóm khách hàng; không mở chức năng bị loại hoặc gate cũ.

## Báo cáo nhà cung cấp — 05/12/2026

RSUP-D001–072 CONFIRMED theo [decision register](report-supplier-decisions-v1.0.md); 11 ảnh Pending, 2 UI Pending; không thay baseline nguồn.

## Báo cáo nhân viên — 05/12/2026

REMP-D001–076 CONFIRMED toàn bộ. [Decision register](report-employee-decisions-v1.0.md). REM-REPORT-076–085 Pending; UI hai mối quan tâm chưa xác minh. Không thay basis BR-REV. 7/7 màn đã có baseline giới hạn.

## Quyết định cấp hệ thống — 05/12/2026

CONFIRMED: câu 1A, 8B và 8 đề xuất còn lại; SFB-01–10 theo [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). INV2-D14–16/D84 (phạm vi Kênh bán) và cho phép bán âm hết hiệu lực tại điểm mâu thuẫn. Giữ lịch sử, không đóng Pending kỹ thuật.

## 05/12/2026 — Thiết lập Hàng hóa

SGO-D001–105 CONFIRMED, [105 quyết định](settings-goods-decisions-v1.0.md). SGO-D075 xác nhận giữ lô/HSD Pending. SFB-01 không thay đổi.

## Hợp nhất v1.1 — 05/12/2026

- Quản lý mẫu in: [85 quyết định đã xác nhận](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md), gồm Phiếu kiểm kho; 12 Pending; không đổi quy tắc nghiệp vụ nguồn.
- 11 trang Thiết lập: [765 đề xuất được xác nhận theo chat, thiếu file nguồn](settings-source-recovery-v1.1.md). Không tự tái tạo nội dung.
- Chủ dự án đồng ý 4 công việc rà soát: hợp nhất nguồn; sửa link/chỉ mục; chuẩn hóa cross-module theo quyết định cũ; phân loại Pending. Không đồng nghĩa duyệt thêm phương án kỹ thuật hoặc đóng Pending.


## Biên bản phục hồi nguồn v1.2

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.

## Cập nhật truy vết v1.5

[07-management/settings-decision-trace-v1.5.md](settings-decision-trace-v1.5.md): 435 câu có văn bản chi tiết, 90 tóm lược, 430 thiếu nội dung từng câu; 955/955 đã duyệt theo nguồn. [08-system-review/System_Decision_Reconciliation_v1.4.md](../08-system-review/System_Decision_Reconciliation_v1.4.md) chứa 24 hạng mục đối chiếu, ưu tiên tại điểm mâu thuẫn. Không bổ sung quyết định mới, giữ lịch sử v1.1–v1.4.

## Snapshot lịch sử v1.6 — 06/12/2026

39 Screen Spec Markdown (38 baseline giới hạn, 1 Draft RET-002); Thiết lập 8/13 có đặc tả chi tiết; 955/955 đã duyệt, 621 chi tiết, 90 tóm lược, 244 thiếu từng câu. 334 thiếu nguyên văn. [Báo cáo](../08-system-review/Settings_Recovery_Three_Pages_v1.6.md) · [Truy vết v1.6](settings-decision-trace-v1.6.md) · [Pending v1.6](pending-settings-register-v1.6.md) · [Danh mục tài liệu v1.6](../08-system-review/System_Traceability_Catalog_v1.6.md). Các số liệu v1.5 trở về trước là snapshot lịch sử.

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Mua hàng | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | 35 | 7 |
| Đơn hàng | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | 85 | 9 |
| Khách hàng | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | 66 | 5 |

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](settings-decision-trace-v1.7.md) · [Pending hiện hành](pending-settings-register-v1.7.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.7.md).

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Sổ quỹ | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 68 | 8 |
| Giao hàng | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 52 | 6 |
| Thông tin cửa hàng | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 64 | 4 |

## Bổ sung v1.8 — 06/12/2026

| Trang | Spec hiện hành | Quyết định | Pending gốc |
|---|---|---:|---:|
| Quản lý tiền tệ | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 60 | 5 |
| Quản lý người dùng | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 90 | 10 |

- [Quản lý tiền tệ](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md): Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.
- [Quản lý người dùng](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md): Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.
