# Nhật ký quyết định hệ thống

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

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

SUP-D01–62 (namespace quản lý; trong [nhật ký NCC](decisions/supplier-decisions-dependencies.md) dùng D01–62): đã xác nhận, gồm quyết định giữ Pending. D36 thay D10, D37 thay phần đổi trang của D05; D38–62 chốt logic công nợ, nhóm, import, số liệu. Không đổi quyết định Hàng hóa hoặc tự chốt nghiệp vụ module nguồn.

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
BOOK-D64–115 xác nhận cả 52; tổng 115. BOOK-002/003 baseline giới hạn; D54/55 đã có nguồn ảnh. Không thu/tính doanh thu trùng tiền cọc; không ghi kho trước hóa đơn; giữ hai tab Đặt hàng. Các giải thích kỹ thuật về dữ liệu nguồn, số tiền đưa, lưu trước chuyển và khóa cạnh tranh không phải phê duyệt thêm nghiệp vụ. [Quyết định](../04-business-rules/booking-rules.md) · [Final Review](reviews/booking-final-review-v1.0.md).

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

[132 quyết định](decisions/customer-decisions-v1.0.md). CUS-D02–04 thay PRICE-D31 và phần nhóm trong D33; bỏ nhóm khách toàn hệ thống quản trị trong scope này. CUS-D112–114 superseded: bỏ Chiết khấu thanh toán khách và QR khách; không ảnh hưởng nghiệp vụ NCC/chiết khấu hàng/QR hóa đơn khác. D81–102 xác nhận lại.

## Nhân viên — 04/12/2026

EMP-D01–60 CONFIRMED theo [danh sách quyết định](decisions/employee-decisions-v1.0.md). D43 thay đề xuất mật khẩu 8 ký tự; password-only tối thiểu 15. Không HR/import/export nhân viên, không xóa vĩnh viễn. Quyền Staff mặc định không cấp, không hạ Admin cuối, actor/assignee tách, snapshot tên theo giao dịch. Catalog quyền chi tiết là PROPOSED, không coi là xác nhận mới.

## Sổ quỹ — 04/12/2026

CASH-D001–115 và CASH-Q01–08 CONFIRMED. [Quyết định đầy đủ](decisions/cashbook-decisions-v1.0.md). Không ví, không monthly close, multiple banks, transfer pair, actual cash posting và cap. Các ảnh thiếu Pending; không mở các nhánh tài chính nguồn chưa chốt.

## Báo cáo cuối ngày — 05/12/2026

REPORT-D001–076 và REPORT-Q01–06: CONFIRMED toàn bộ. 9 ảnh Pending. [Danh sách quyết định](decisions/report-daily-decisions-v1.0.md). Không làm Báo cáo Tài chính/Kênh bán; không bỏ dữ liệu nguồn. Chỉ chốt SCR-REPORT-001.

## Báo cáo bán hàng — 05/12/2026

RSALES-D001–100 CONFIRMED (5 + 95). [Quyết định](decisions/report-sales-decisions-v1.0.md). Bảng giá Pending, không kênh bán, banner, chart export; năm mối quan tâm. Scope không đóng dependency.

## Báo cáo đặt hàng — 05/12/2026

RBOOK-D001–100 CONFIRMED; [100 quyết định](decisions/report-booking-decisions-v1.0.md). 11 ảnh Pending; không tác động tồn kho, doanh thu, sổ quỹ.

## Báo cáo hàng hóa — 05/12/2026

RGOODS-D001–125 và PA-01–06 CONFIRMED. [Quyết định](decisions/report-goods-decisions-v1.0.md). 16 ảnh thiếu REM-REPORT-034–049 Pending; bốn mối quan tâm chỉ nguyên tắc. Không mở gate nguồn.

## Báo cáo khách hàng — 05/12/2026

RCUST-D001–115 và RCUST-PA01–06 CONFIRMED theo [decision register](decisions/report-customer-decisions-v1.0.md). UI Bán hàng chốt; ba UI còn lại Pending. Không nhóm khách hàng; không mở chức năng bị loại hoặc gate cũ.

## Báo cáo nhà cung cấp — 05/12/2026

RSUP-D001–072 CONFIRMED theo [decision register](decisions/report-supplier-decisions-v1.0.md); 11 ảnh Pending, 2 UI Pending; không thay baseline nguồn.

## Báo cáo nhân viên — 05/12/2026

REMP-D001–076 CONFIRMED toàn bộ. [Decision register](decisions/report-employee-decisions-v1.0.md). REM-REPORT-076–085 Pending; UI hai mối quan tâm chưa xác minh. Không thay basis BR-REV. 7/7 màn đã có baseline giới hạn.

## Quyết định cấp hệ thống — 05/12/2026

CONFIRMED: câu 1A, 8B và 8 đề xuất còn lại; SFB-01–10 theo [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). INV2-D14–16/D84 (phạm vi Kênh bán) và cho phép bán âm hết hiệu lực tại điểm mâu thuẫn. Giữ lịch sử, không đóng Pending kỹ thuật.

## 05/12/2026 — Thiết lập Hàng hóa

SGO-D001–105 CONFIRMED, [105 quyết định](decisions/settings-goods-decisions-v1.0.md). SGO-D075 xác nhận giữ lô/HSD Pending. SFB-01 không thay đổi.

## Hợp nhất v1.1 — 05/12/2026

- Quản lý mẫu in: [85 quyết định đã xác nhận](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md), gồm Phiếu kiểm kho; 12 Pending; không đổi quy tắc nghiệp vụ nguồn.
- 11 trang Thiết lập: [765 đề xuất được xác nhận theo chat, thiếu file nguồn](traceability/settings-source-recovery-v1.1.md). Không tự tái tạo nội dung.
- Chủ dự án đồng ý 4 công việc rà soát: hợp nhất nguồn; sửa link/chỉ mục; chuẩn hóa cross-module theo quyết định cũ; phân loại Pending. Không đồng nghĩa duyệt thêm phương án kỹ thuật hoặc đóng Pending.


## Biên bản phục hồi nguồn v1.2

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.

## Cập nhật truy vết v1.5

[07-management/settings-decision-trace-v1.5.md](../09-archive/previous-versions/settings-decision-trace-v1.5.md): 435 câu có văn bản chi tiết, 90 tóm lược, 430 thiếu nội dung từng câu; 955/955 đã duyệt theo nguồn. [08-system-review/reviews/System_Decision_Reconciliation_v1.4.md](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md) chứa 24 hạng mục đối chiếu, ưu tiên tại điểm mâu thuẫn. Không bổ sung quyết định mới, giữ lịch sử v1.1–v1.4.

## Snapshot lịch sử v1.6 — 06/12/2026

39 Screen Spec Markdown (38 baseline giới hạn, 1 Draft RET-002); Thiết lập 8/13 có đặc tả chi tiết; 955/955 đã duyệt, 621 chi tiết, 90 tóm lược, 244 thiếu từng câu. 334 thiếu nguyên văn. [Báo cáo](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.6.md) · [Truy vết v1.6](../09-archive/previous-versions/settings-decision-trace-v1.6.md) · [Pending v1.6](../09-archive/previous-versions/pending-settings-register-v1.6.md) · [Danh mục tài liệu v1.6](../09-archive/previous-versions/System_Traceability_Catalog_v1.6.md). Các số liệu v1.5 trở về trước là snapshot lịch sử.

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Mua hàng | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | 35 | 7 |
| Đơn hàng | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | 85 | 9 |
| Khách hàng | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | 66 | 5 |

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending hiện hành](../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Danh mục tài liệu](../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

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

## Tích hợp Store–Origin — 11/12/2026

Chủ dự án chốt nguồn dữ liệu gốc (PM-01). Chi tiết và hệ quả: [ADR 0002](../../docs/adr/0002-store-source-of-truth.md).

| Mã | Nội dung |
| --- | --- |
| DEC-INT-001 | Store là nơi duy nhất tạo/sửa hàng hóa: Product, SKU, mã, barcode, đơn vị và quy đổi, biến thể, nhóm hàng, thương hiệu, trạng thái kinh doanh. Origin giữ bản sao chỉ đọc |
| DEC-INT-002 | Giá bán trên website lấy từ Bảng giá chung của Store. Giá gạch, coupon, tích điểm do Origin quản lý |
| DEC-INT-003 | Store là nguồn gốc của tồn kho, chứng từ kho và giá vốn. Origin chỉ đọc tồn khả dụng |
| DEC-INT-004 | Nội dung web (mô tả, cách dùng, thành phần, số công bố, ảnh web, slug/SEO, nổi bật, banner, đánh giá) do Origin quản lý, gắn với SKU nhận từ Store |
| DEC-INT-005 | Cutover 17/01/2027: Origin ngừng ghi danh mục, giá và kho; dữ liệu Origin chuyển vào Store theo kế hoạch PM-19 |

Chưa thuộc quyết định này: đơn website và mốc trừ kho (PM-04), lô/HSD (PM-02), cơ chế đồng bộ và xác thực (PM-18). Không thay đổi SFB-01–10.

## Lô/HSD — 11/12/2026

Chủ dự án chốt PM-02. Chi tiết và hệ quả: [ADR 0003](../../docs/adr/0003-no-lot-expiry-tracking.md).

| Mã | Nội dung |
| --- | --- |
| DEC-LOT-001 | Store không quản lý lô/HSD trong phạm vi 5 tuần và bản go-live. Tồn, chứng từ, kiểm kho, thẻ kho, báo cáo đều theo SKU. SGO-D075 và SGO-P10 giữ Pending |
| DEC-LOT-002 | Cutover chỉ chuyển tổng tồn theo SKU từ Origin, không chuyển thông tin lô. Việc có tính lô đã hết hạn vào tồn hay không thuộc PM-19 |
| DEC-LOT-003 | Sau cutover, website không còn tự loại hàng hết hạn. Chủ shop theo dõi HSD ngoài hệ thống và loại hàng hết hạn khỏi tồn bằng phiếu Kiểm kho |

Định hướng khi mở lại SGO-P10, chưa có hiệu lực: bắt buộc HSD theo cờ “Quản lý HSD” của từng SKU; cảnh báo sắp hết hạn mặc định trước 30 ngày, chỉnh được.

## Phân quyền — 11/12/2026

Chủ dự án chốt PM-03 trên nền SFB-09 và SCR-SETTINGS-USER-001 câu 49–90. Chi tiết và hệ quả: [ADR 0004](../../docs/adr/0004-rbac-admin-staff.md).

| Mã | Nội dung |
| --- | --- |
| DEC-RBAC-001 | Một Admin duy nhất là chủ shop, không bị ngừng hoạt động hoặc hạ quyền; mọi tài khoản khác là Staff. P09 giữ Pending đến sau go-live |
| DEC-RBAC-002 | [Danh mục quyền v0.1](employee-permission-catalog-v0.1.md) là bản nền cho P08. ARC-03 bổ sung quyền Báo cáo, Sổ quỹ, Thiết lập và mapping endpoint (P10); chủ dự án duyệt bản cuối trước BE-03 |
| DEC-RBAC-003 | Không có mẫu quyền; Staff mới không có quyền nào, Admin tick từng quyền. Bỏ các vai trò kỹ thuật WAREHOUSE/ORDERS/ACCOUNTING |
| DEC-RBAC-004 | Staff có quyền xem chứng từ mặc định chỉ thấy chứng từ của mình; “xem của người khác” và “sửa của người khác” là hai quyền riêng |

## Đơn website — 11/12/2026

Chủ dự án chốt PM-04. Chi tiết và hệ quả: [ADR 0005](../../docs/adr/0005-web-orders-as-bookings.md).

| Mã | Nội dung |
| --- | --- |
| DEC-WEB-001 | Đơn website vào Store thành Phiếu đặt hàng (Phiếu tạm) và được xử lý trong Store: Xử lý đơn → Hóa đơn giao hàng → Vận đơn → trừ kho khi Đã lấy hàng. Màn quản lý đơn trên Filament chỉ đọc từ cutover |
| DEC-WEB-002 | Phiếu lưu “Mã đơn web” làm tham chiếu ngoài để tìm, đối soát và chống trùng; không có trường, bộ lọc hay báo cáo Kênh bán (SFB-08 giữ nguyên) |
| DEC-WEB-003 | Khách web ghép theo SĐT người nhận: đúng một khách thì gắn, chưa có thì tạo mới, trùng nhiều thì để Khách lẻ kèm cảnh báo; địa chỉ giao lưu snapshot |
| DEC-WEB-004 | Không giữ hàng cho đơn web. Website chặn đặt khi tồn Store không đủ lúc đặt; thiếu hàng lúc tạo hóa đơn thì nhân viên xử lý với khách. Không override SFB-01 |

Cập nhật 12/12/2026 — Thanh toán, COD và phí giao hàng theo PM-14/[ADR 0013](../../docs/adr/0013-payment-and-cod.md). Nghiệp vụ coupon, trạng thái, hủy và trả đơn web đã chốt tại PM-18/[ADR 0016](../../docs/adr/0016-store-origin-integration-business.md). Phần kỹ thuật đã chốt ngày 23/12/2026 (DEC-INT-010–016).

## Phạm vi go-live — 11/12/2026

Chủ dự án chốt PM-05. Danh sách màn theo nhóm và hệ quả: [ADR 0006](../../docs/adr/0006-go-live-scope.md).

| Mã | Nội dung |
| --- | --- |
| DEC-SCOPE-001 | Nhóm A ghi thật 32 màn; nhóm B bản tối thiểu 5 màn (REPORT-001, 002, 004 chỉ Bán hàng; Lịch sử thao tác chỉ xem; Mẫu in dùng mẫu mặc định); nhóm C hoãn 7 màn (ORD-RET-002, REPORT-003/005/006/007, SETTINGS-SECURITY, SETTINGS-LOCK) |
| DEC-SCOPE-002 | Bán tại quầy bằng Store: POS INV-002 bật đủ Bán thường, Bán nhanh, Bán giao hàng; ngừng bán trên KiotViet từ cutover |
| DEC-SCOPE-003 | Đóng hoàn toàn G01, G06, G08, G09 trước go-live; G02–G05, G07 đóng đủ cho màn nhóm A/B; G10 không chặn go-live |
| DEC-SCOPE-004 | Nếu đến ngày 28 còn màn nhóm A/B chưa xong thì giữ phạm vi và lùi go-live/cutover |

Thay cho câu hỏi riêng của PM-13: RET-002 hoãn sau go-live.

## Đơn vị quy đổi — 11/12/2026

Chủ dự án chốt PM-08. Chi tiết: [ADR 0007](../../docs/adr/0007-conversion-units.md). Đóng phần còn mở của PRD-DEP-02/14 về độ chính xác, mã/barcode theo đơn vị và phạm vi chứng từ.

| Mã | Nội dung |
| --- | --- |
| DEC-UOM-001 | Số lượng và hệ số quy đổi chỉ là số nguyên; hệ số đơn vị quy đổi ≥ 2 |
| DEC-UOM-002 | Đơn vị quy đổi không có mã hàng/barcode riêng; chọn đơn vị trên dòng chứng từ |
| DEC-UOM-003 | Dùng đơn vị quy đổi ở Nhập, Trả hàng nhập, Đặt hàng, Hóa đơn/POS, Trả hàng bán; Kiểm kho, thẻ kho, tồn, báo cáo và website theo đơn vị cơ bản |
| DEC-UOM-004 | Khóa hệ số sau giao dịch đầu tiên; đổi thì ngừng đơn vị cũ, tạo đơn vị mới; dòng chứng từ lưu snapshot đơn vị và hệ số |

## Tab Thông tin hàng hóa — 11/12/2026

Chủ dự án chốt PM-09. Chi tiết: [ADR 0008](../../docs/adr/0008-product-info-tab.md).

| Mã | Nội dung |
| --- | --- |
| DEC-PINFO-001 | Bắt buộc Tên, Nhóm hàng, Đơn vị cơ bản; trọng lượng lưu gram, nhập g/kg; NCC tự gắn khi phiếu nhập hoàn thành |
| DEC-PINFO-002 | Chỉ có loại Hàng hóa; ẩn trường, cột, bộ lọc Loại hàng |
| DEC-PINFO-003 | Bán trực tiếp theo từng đơn vị, mặc định bật; màn bán và website chỉ dùng đơn vị bật cờ của SKU đang kinh doanh |
| DEC-PINFO-004 | Staff có quyền tạo/sửa hàng được tạo nhanh nhóm/thương hiệu/vị trí; sửa/xóa danh mục chỉ Admin ở Thiết lập |

## Mã tự sinh — 11/12/2026

Chủ dự án chốt PM-07. Bảng tiền tố đầy đủ: [ADR 0009](../../docs/adr/0009-auto-codes.md). Bổ sung cho SCR-SET-ORDER-001 câu 65–78 và BR-IC-002; đóng phần định dạng của HH22.

| Mã | Nội dung |
| --- | --- |
| DEC-CODE-001 | Mọi mã = tiền tố + 6 chữ số đệm 0, tự dài thêm khi vượt; SP, PN, THN, KK, DH, HD, TH, VD, PT, PC, KH, NCC, NV. Phiếu thu/chi tự động cũng dùng PT/PC |
| DEC-CODE-002 | SKU để trống mã thì sinh SP kế tiếp, bỏ qua số đã bị mã nhập tay chiếm |
| DEC-CODE-003 | Bộ đếm nối tiếp số cuối KiotViet tại cutover; SP theo số lớn nhất đã chuyển, chứng từ/đối tượng theo số PM nhập |
| DEC-CODE-004 | Không nhảy số: bộ đếm khóa dòng trong cùng giao dịch lưu; mã sinh khi lưu lần đầu, không dùng lại mã đã hủy |

## Giá vốn — 12/12/2026

Chủ dự án chốt PM-10. Công thức và ví dụ: [ADR 0010](../../docs/adr/0010-cost-contract.md). Đóng DEP-IC-003, DEP-IC-007, IMP2-D42 (phần chi phí) và phần giá vốn/tồn âm của G01.

| Mã | Nội dung |
| --- | --- |
| DEC-COST-001 | WAC khi tồn trước > 0; khi tồn trước ≤ 0 giá vốn mới = giá nhập; nghiệp vụ xuất và kiểm kho tăng không đổi giá vốn; lưu 6 số lẻ, tiền làm tròn half-up |
| DEC-COST-002 | Mang nguyên tồn âm từ hệ thống cũ sang; SKU tồn ≤ 0 không bán/xuất được cho tới khi tồn dương; có cảnh báo Tồn âm |
| DEC-COST-003 | Giá vốn đầu kỳ lấy từ file KiotViet ngày cutover, thiếu thì lấy cost_price Origin |
| DEC-COST-004 | SKU chưa có giá vốn khi kiểm kho tăng: Admin nhập giá vốn trên dòng, không gán 0 |
| DEC-COST-005 | Chi phí nhập ngoài tiền hàng không vào giá vốn, ghi phiếu chi Sổ quỹ |

## Thao tác Hàng hóa đang hoãn — 12/12/2026

Chủ dự án chốt PM-11. Chi tiết: [ADR 0011](../../docs/adr/0011-product-deferred-actions.md). Thay PRD-DEC-66 cho các mục được mở.

| Mã | Nội dung |
| --- | --- |
| DEC-PACT-001 | Mở Ngừng/Kích hoạt lại (Admin + Staff có quyền sửa hàng); SKU ngừng giữ tồn/lịch sử, ẩn khỏi màn bán và website, vẫn nhập/kiểm/trả được; chứng từ đang mở xử lý tiếp có cảnh báo |
| DEC-PACT-002 | Mở Xóa chỉ cho Admin, chỉ SKU chưa từng có dòng chứng từ/biến động và tồn 0; xóa hẳn có audit; không đủ điều kiện thì gợi ý Ngừng kinh doanh |
| DEC-PACT-003 | Hoãn In tem mã |
| DEC-PACT-004 | Mở Ngừng/Kích hoạt hàng loạt (≤100 SKU, một giao dịch) và Xuất Excel theo bộ lọc; hoãn Import Excel và xóa hàng loạt |

## Mẫu xuất và mẫu in — 12/12/2026

Chủ dự án chốt PM-12. Chi tiết: [ADR 0012](../../docs/adr/0012-export-and-print.md). Đóng PRD-DEP-04 về định dạng xuất và phần khổ giấy của mẫu mặc định.

| Mã | Nội dung |
| --- | --- |
| DEC-OUT-001 | Hóa đơn và Trả hàng bán có mẫu K80 và A4; các chứng từ khác A4 dọc; không làm mẫu Đổi trả |
| DEC-OUT-002 | Mẫu mặc định gồm đầu trang shop, bảng dòng, tổng/đã trả/còn nợ; Hóa đơn in QR VietQR theo tài khoản mặc định và số còn phải trả |
| DEC-OUT-003 | Xuất XLSX và CSV (UTF-8 BOM) toàn bộ kết quả lọc, cột tiền/giá vốn theo quyền, chống formula injection, có audit |
| DEC-OUT-004 | Xuất tải ngay, tối đa 50.000 dòng; vượt thì yêu cầu thu hẹp bộ lọc |

## Thanh toán và COD — 12/12/2026

Chủ dự án chốt PM-14. Chi tiết: [ADR 0013](../../docs/adr/0013-payment-and-cod.md). Đóng G03, G04 ở mức đủ cho màn nhóm A.

| Mã | Nội dung |
| --- | --- |
| DEC-PAY-001 | Tiền mặt + Chuyển khoản, trả kết hợp; trả thiếu thành nợ khách (bắt buộc chọn khách); thừa thì thối tiền mặt; mỗi lần thu sinh PT |
| DEC-PAY-002 | Phiếu đặt nhận trả trước (PT), tự trừ vào hóa đơn khi chuyển; hủy phiếu đặt còn cọc chỉ Admin, kèm PC hoàn hoặc lý do giữ |
| DEC-PAY-003 | COD là nợ khách đến khi xác nhận thủ công trên một/nhiều vận đơn với số thực nhận và tài khoản nhận; thiếu vẫn là nợ, Admin xóa nợ có lý do |
| DEC-PAY-004 | Phí giao hàng thu khách là dòng riêng, không tính doanh thu; phí hãng trừ khi xác nhận COD tự sinh PC, phí trả riêng lập PC |
| DEC-PAY-005 | Thời điểm tiền = lúc xác nhận (giờ VN); idempotency key; phiếu đã ghi không sửa số tiền, chỉ hủy theo PM-23 |

## Hủy và đảo chứng từ — 12/12/2026

Chủ dự án chốt PM-23. Ma trận đầy đủ: [ADR 0014](../../docs/adr/0014-cancel-reversal-matrix.md). Đóng G05 ở mức đủ cho màn nhóm A; đóng BR-IMP2-34, BR-RET-59, BOOK-D57, INV-D54, SHIP-D77, BR-SRET-14 về hủy.

| Mã | Nội dung |
| --- | --- |
| DEC-CXL-001 | Phiếu nhập, Trả hàng nhập, Kiểm kho, Trả hàng bán đã hoàn thành không hủy; sửa sai bằng chứng từ ngược |
| DEC-CXL-002 | Hóa đơn chỉ hủy khi chưa xuất kho (Admin): vận đơn hủy theo, xóa nợ/COD, tiền đã thu bắt buộc PC hoàn; đã xuất thì Trả hàng hoặc Chuyển hoàn |
| DEC-CXL-003 | Hủy hóa đơn từ phiếu đặt: lượng trở về chưa xử lý, cọc quay về phiếu đặt, phiếu đặt mở lại |
| DEC-CXL-004 | Staff chỉ hủy chứng từ mình tạo chưa phát sinh kho/tiền/nợ; còn lại chỉ Admin; bắt buộc lý do, audit, không hủy hàng loạt, không hồi tố |
| DEC-CXL-005 | Phiếu thu/chi lập tay Admin hủy được (khôi phục công nợ); phiếu tự sinh chỉ hủy qua chứng từ nguồn; chuyển quỹ hủy cả hai vế |

## Pending trong 11 trang Thiết lập — 12/12/2026

Chủ dự án chốt PM-16. Bảng xử lý từng mục: [ADR 0015](../../docs/adr/0015-settings-pending-disposition.md).

| Mã | Nội dung |
| --- | --- |
| DEC-SET-001 | Mục Pending chỉ thiếu ảnh giao diện: agent-fe tự thiết kế theo mẫu dùng chung, không chờ ảnh tham chiếu |
| DEC-SET-002 | Ẩn Thu khác và In báo giá; trả hàng không giới hạn ngày, chỉ theo lượng đã mua chưa trả |
| DEC-SET-003 | Không hạn mức/thời hạn công nợ; màn bán chỉ hiện nợ hiện tại của khách |
| DEC-SET-004 | Chuyển hoàn: chỉ nhập lại kho lượng nhận về còn bán được (giá vốn lúc xuất); thiếu/mất/hỏng ghi trên vận đơn; bồi thường hãng lập phiếu thu tay |
| DEC-SET-005 | Lịch sử thao tác lưu vĩnh viễn; in lại chứng từ cũ dùng snapshot thông tin cửa hàng lúc lập |
| DEC-SET-006 | Tiền tệ chỉ VND không số lẻ, trang chỉ đọc; tiền numeric(18,0), đơn giá/giá vốn numeric(18,6) |

## Tích hợp Store–Origin: nghiệp vụ — 12/12/2026

Chủ dự án chốt phần nghiệp vụ của PM-18. Chi tiết: [ADR 0016](../../docs/adr/0016-store-origin-integration-business.md). Phần kỹ thuật chốt ngày 23/12/2026 (DEC-INT-010–016).

| Mã | Nội dung |
| --- | --- |
| DEC-INT-006 | Tồn khả dụng web = tồn thực tế − lượng phiếu đặt chưa xử lý; web hiện Còn hàng / Sắp hết (≤5) / Hết hàng, không hiện số |
| DEC-INT-007 | 6 trạng thái web ánh xạ từ phiếu đặt/hóa đơn/vận đơn; khách tự hủy khi Chờ xác nhận và chưa trả trước |
| DEC-INT-008 | Coupon giữ ở Origin, gửi sang Store thành giảm giá toàn phiếu kèm mã trong ghi chú; điểm thưởng tắt |
| DEC-INT-009 | Thay đổi phản ánh lên web ≤1 phút qua outbox, đối soát mỗi đêm; lúc đặt hàng kiểm trực tiếp tồn và giá với Store, Store không phản hồi thì không nhận đơn |
| DEC-INT-010 | Origin hỏi Store mỗi 15–30 giây, không webhook |
| DEC-INT-011 | Xác thực máy–máy bằng Keycloak, tài khoản riêng từng môi trường |
| DEC-INT-012 | Phải có phí giao mới nhận đơn web; miễn phí gửi rõ 0 |
| DEC-INT-013 | Trả trước trên web bằng 0 cho tới khi có cổng thanh toán thật |
| DEC-INT-014 | Coupon trừ lượt khi Store nhận đơn; hủy trước hóa đơn thì trả lại lượt |
| DEC-INT-015 | SĐT trùng nhiều khách hoặc khách đã ngừng: ghi Khách lẻ kèm cảnh báo |
| DEC-INT-016 | Ngưỡng Sắp hết do Store giữ, mặc định 5 |

## Phạm vi 3 báo cáo — 12/12/2026

Chủ dự án chốt PM-22. Chi tiết: [ADR 0017](../../docs/adr/0017-report-scope.md).

| Mã | Nội dung |
| --- | --- |
| DEC-RPT-001 | Cuối ngày bật Bán hàng, Hàng hóa, Thu chi; Bán hàng bật Thời gian, Lợi nhuận gộp, Trả hàng (hoãn Giảm giá HĐ, Nhân viên); Hàng hóa chỉ Bán hàng |
| DEC-RPT-002 | Doanh thu theo ngày bán (giờ VN), có cột Đã thu/Còn phải thu; ẩn cơ sở Thanh toán đủ điều kiện; không tính phí giao hàng và hóa đơn hủy |
| DEC-RPT-003 | Staff được cấp xem Cuối ngày (mặc định giao dịch của mình); Bán hàng, Hàng hóa, giá vốn, lợi nhuận chỉ Admin; xuất/in theo cùng quyền |

## Pending còn lại trong Screen Spec — 12/12/2026

Chủ dự án chốt 7 câu Q1–Q7 của [Đối chiếu Pending với ADR v1.0](../08-system-review/System_Pending_Resolution_v1.0.md). Chi tiết: [ADR 0018](../../docs/adr/0018-pending-resolution.md).

| Mã | Nội dung |
| --- | --- |
| DEC-PND-001 | Không lùi ngày chứng từ; ngày = lúc hoàn thành/ghi nhận; ngày hóa đơn NCC là trường tham chiếu |
| DEC-PND-002 | Trả hàng nhập giảm công nợ NCC; trả thừa thành khoản NCC nợ lại, thu bằng phiếu thu tay |
| DEC-PND-003 | Thời gian giao = ngày giao dự kiến; hoàn thành = lúc Đã giao; Số ngày chờ = ngày đặt → hôm nay của phiếu chưa xong/hủy |
| DEC-PND-004 | x/y trên phiếu đặt = đã lập hóa đơn / lượng đặt |
| DEC-PND-005 | Có giảm giá dòng và toàn phiếu; giảm phiếu phân bổ theo tỷ lệ thành tiền, half-up, dư dồn dòng cuối |
| DEC-PND-006 | Hóa đơn/vận đơn đã ghi nhận chỉ sửa thông tin phụ khi chưa lấy hàng; dòng, giá, tiền không sửa |
| DEC-PND-007 | Ẩn 15 thao tác chưa có quy tắc (Gộp đơn, Kết thúc, Trả nhanh, VAT, Import NCC…); giữ Sao chép, Đổi khách, Hoàn cọc |

## Chọn bảng giá khi lưu hàng hóa — 16/12/2026

Chủ shop chốt cho [C13 của SCR-PRODUCT-001](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), theo khóa SKU × đơn vị bán của [SCR-PRICE-001](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md):
- Ô trống không ghi giá riêng và không xóa giá đã lưu; nhập 0 là đặt giá 0.
- **Xong** chỉ giữ nháp trong form. Lưu hàng hóa mới ghi giá phụ cùng thay đổi của SKU.
- Không sửa Bảng giá chung, giá website, giá vốn hay tồn. Quản trị toàn màn Thiết lập giá, công thức, áp dụng tại quầy và các mục Pending khác không thuộc đợt nối C13.

## Quyền Staff giao hàng, trả hàng và thêm khách nhanh — 24/12/2026

Chủ dự án chốt kế hoạch chặng 165. Chi tiết: [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md).

| Mã | Nội dung |
| --- | --- |
| DEC-165-001 | Staff giao và nhận trả theo sáu quyền riêng, mặc định không cấp; kiểm API và phạm vi chứng từ |
| DEC-165-002 | Staff không bán thiếu, không giảm giá đơn giao trực tiếp; COD được phép, giữ giảm giá phiếu đặt nguồn; thu trước cần quyền thu tiền |
| DEC-165-003 | COD, hãng nợ, hoàn tiền, hủy hóa đơn giao, phân phụ trách, sửa người bán, thiết lập/tổng quan, xuất file và Sổ quỹ vẫn chỉ Admin |
| DEC-165-004 | Thêm khách nhanh dùng form/API hiện có, cần customer.create, giữ giỏ và chống lưu lặp |
| DEC-165-005 | Không hóa đơn điện tử |

## Tiêu chí hoãn sau lần khách dùng thử đầu — 25/12/2026

Chủ dự án duyệt khi review PR 89 (chặng 166). Lý do từng dòng: [bàn giao chặng 166](../../docs/progress/stage-166-handoff.md).

| Mã | Nội dung |
| --- | --- |
| DEC-166-001 | Hoãn 18 tiêu chí: PRD-AC-11, 15; AC-PRICE-08, 10; SUP-AC04; AC-IMP2-29; AC-IMP-25; RET-AC29; AC-IC-078; EC-IC-032; HH44; CUS-AC029; AC-BOOK-24, 27, 35, 37, 41, 43 |
| DEC-166-002 | Riêng AC-BOOK-43: Đổi khách trên phiếu đặt từng được giữ ở DEC-PND-007, nay hoãn cùng đợt; các mục khác của DEC-PND-007 không đổi |

## Mở lại bảy mục chặng 167 — 25/12/2026

Theo plan-chang-167 đã chốt, hoàn tất phần tương ứng của DEC-166-001 và DEC-166-002; bằng chứng tại [bàn giao chặng 167](../../docs/progress/stage-167-handoff.md).

| Mã | Nội dung |
| --- | --- |
| DEC-167-001 | Không còn hoãn SUP-AC04, CUS-AC029, AC-BOOK-24, 35, 37, 41, 43. BOOK-D99: chỉ đổi khách phiếu thủ công Nháp/Đang mở chưa từng nhận cọc (hoàn hết vẫn khóa), chưa có hóa đơn/đơn giao; giữ giá/giảm giá/hàng và chọn lại địa chỉ. Kiểm quyền, phiên bản, replay và trigger 114. Đặt vượt tồn sau quy đổi chỉ cảnh báo, không giữ/trừ hàng. Tiền khách đưa chỉ phục vụ tính tiền thừa, quỹ ghi số thực thu. Lọc NCC số mua theo kỳ, nợ hiện tại signed; lọc nợ khách sau lũy kế. Các mục DEC-166-001 khác và DEC-PND-007 khác không đổi. |

HH38: nhãn Ngừng kinh doanh theo trạng thái SKU hiện tại tại chi tiết/sửa phiếu OPEN, chuyển đơn giao và lập phiếu trả hàng nhập; không thay đổi ADR 0011 hay mở bán mới. Không tự nghiệm thu toàn BE-42.

## Quyết định phạm vi chặng 169 — 26/12/2026

Theo plan-chang-169 đã chốt, không mở lại các nghiệp vụ Pending hoặc đổi công thức tiền, nợ, tồn, giá vốn; máy chủ vẫn là nơi tính cuối cùng.

| Mã | Nội dung |
| --- | --- |
| DEC-169-001 | Hoãn AC-INV2-23, AC-INV-008: giữ tích lọc ngay; AC-INV2-20: giữ lưới 30 hàng, không thêm 24/12; AC-INV2-05: giữ màu thiết kế mới; AC-BOOK-31/44: giữ màn Đặt hàng riêng, không gộp tab hóa đơn; AC-BOOK-32: phím F3/F4 đã triển khai, phần chọn bảng giá phiếu đặt hoãn (giá chung); AC-CASH-040: xác nhận COD chỉ tại màn Xác nhận COD. Không ghi Đạt toàn dòng vì phần được hoãn. |

Chặng 169 không tự mở trạng thái/danh mục hoặc thao tác đã hoãn khác; không đổi Schedule. Chủ dự án review và quyết định nghiệm thu.

## Quyết định phạm vi chặng 170 — 26/12/2026

Theo plan-chang-170, giữ nguyên tiền/nợ/tồn/giá vốn và quyền; không bật Pending, không deploy.

| Mã | Nội dung |
| --- | --- |
| DEC-170-001 | Hoãn AC-BOOK-08 (dùng ngày lập), AC-BOOK-15 và CUS-AC003 (giữ một trang), AC-SRET-46/47 (chọn nguồn ngay trong trang), AC-INV2-40 (gộp dòng SKU/đơn vị như trước), AC-DASH-043 (N/A khi chưa có phân bổ cấn nợ cấp dòng). Không ghi Đạt các tiêu chí này. |

Không đổi các quyết định hoãn cũ hoặc Schedule; nghiệm thu thuộc chủ dự án, test mẫu không phải nghiệm thu shop.

## Quyết định phạm vi chặng 171 — 26/12/2026

Theo plan-chang-171 đã chốt, giữ nguyên công thức và quyền; các khác biệt dưới đây là Hoãn, không phải Đạt toàn bộ thiết kế gốc.

| Mã | Nội dung |
| --- | --- |
| DEC-171-001 | Hoãn AC-INV2-13 công tắc COD riêng (giữ ô “Đã nhận tiền trước khi giao”, cùng kết quả); AC-INV2-28 sửa đơn giá trực tiếp trong giỏ (giữ giảm giá/bảng giá, chưa chốt quyền sửa); AC-INV-018 bố cục chi tiết hóa đơn hai tab (giữ một trang như phiếu đặt/khách; không bỏ kiểm quyền và che tiền); phần nhập khách từ file của FR-AC-CUS-03/CUS-AC043/044 (làm khi chuyển dữ liệu, đã Hoãn 163.5). Không mở API/Pending hay thay đổi tiền/nợ/tồn/giá vốn, không tự nghiệm thu. |

## Quyết định phạm vi chặng 172 — 26/12/2026

Theo plan-chang-172, chủ dự án chọn giữ giao diện hiện tại cho khách dùng thử, xem lại sau khi có góp ý. Không thêm màn mới, không đổi công thức tiền, nợ, tồn, giá vốn hoặc quyền.

| Mã | Nội dung |
| --- | --- |
| DEC-172-001 | Hoãn 12 tiêu chí: AC-RSALES-001/AC-RGOODS-001 giữ Bảng/Hôm nay; AC-RSALES-006/AC-RGOODS-003 giữ 7 ngày qua; AC-RSALES-013/015 giữ xem theo ngày, không mở nhóm kỳ; AC-RSALES-021 giữ biểu đồ doanh thu thuần, ghi rõ nhãn, không vẽ lợi nhuận gộp; AC-RGOODS-012 giữ một ô chọn cách gộp; AC-RGOODS-019/AC-REPORT-018 giữ tổng đầu trang và bố cục cột chung; AC-RGOODS-028 không mở đổi hàng; AC-RGOODS-043 thiếu đủ 10 dòng nguồn ảnh, không bịa dữ liệu. Không ghi Đạt toàn bộ các tiêu chí này. |
| DEC-172-002 | AC-DEL-36: danh sách Vận đơn mở từ Quản lý giao hàng (lọc theo trạng thái) là báo cáo chi tiết; không làm trang riêng. Trạng thái vận đơn là nguồn chung cho tổng quan, danh sách và hóa đơn; chuyển trạng thái không làm dịch chuyển tiền/tồn khi quy tắc hiện hành không ghi sổ. Nghiệm thu kỹ thuật cần ca reload cả ba màn và đối chiếu số tiền/tồn; không nghiệm thu thay chủ dự án. |

## Phạm vi chặng 173 — 28/12/2026

Theo ke-hoach-chang-173-175 đã chốt, [ADR 0017 bổ sung](../../docs/adr/0017-report-scope.md#bổ-sung-chặng-173--28122026):

| Mã | Nội dung |
| --- | --- |
| DEC-173-001 | Mở REPORT-003/005/006/007 với mối quan tâm đã chốt; chỉ Admin; Bảng/Hôm nay, Top 10, Excel/CSV/PDF/in cùng snapshot; không kênh bán/chi nhánh. |
| DEC-173-002 | Phiếu đặt không tính hủy, chỉ tính một lần, giá trị dòng trước giảm toàn phiếu; báo cáo bán theo ngày bán/trả, khách lẻ một nhóm, trả quy người bán gốc; nợ theo ledger signed, nhập/trả theo chứng từ, không theo thực chi, thiếu giá vốn N/A. |

Chỉ dữ liệu mẫu, chưa deploy hoặc nghiệm thu của chủ dự án.

## Quyết định chặng 174 — 28/12/2026

| Mã | Nội dung |
|---|---|
| DEC-174-001 | Mở đổi hàng ORD-RET-002: cấn nợ gốc trước, bù hàng mới không sinh tiền, chỉ thu/chi chênh thực tế; hai chứng từ cùng transaction, nguồn và quyền theo ADR 0024. |
| DEC-174-002 | Trả nhanh chỉ Admin, tự nhập giá hoàn, bắt buộc lý do, nhận hàng bán được theo giá vốn hiện tại; không cấn nợ khách, không kèm đổi. |

Xem [ADR 0024](../../docs/adr/0024-stage-174-exchange-quick-return.md). Các phạm vi khác giữ nguyên, không tự nghiệm thu.

DEC-174-003: Chủ dự án xác nhận trả/đổi tiếp hóa đơn đổi bằng truy vết thực thu gốc, không hoàn trùng; hàng hỏng ghi tài chính có lý do, không tăng tồn bán được và không đảo giá vốn lịch sử (ADR 0024).

## Quyết định chặng 175 — 28/12/2026

| Mã | Nội dung |
|---|---|
| DEC-175-001 | Mở sáu mối quan tâm Bán hàng/Hàng hóa theo kế hoạch, Admin, snapshot chung. |
| DEC-175-002 | Giảm giá snapshot không trùng phân bổ; nhóm nhân viên cùng nguồn 173; lợi nhuận hàng hóa dùng giá vốn lịch sử cùng quy tắc Bán hàng, 174. |
| DEC-175-003 | Giá trị kho as-of theo version ledger và giá vốn sau, tính cả tồn âm/ngừng kinh doanh; xuất nhập tồn đối chiếu sổ từng SKU, không gộp đơn vị không tương thích. |

Xem [ADR 0017](../../docs/adr/0017-report-scope.md). Không tự nghiệm thu, không deploy.

## Chặng 176 — 28/12/2026

DEC-176-001–006: mở tách dòng, Admin sửa giá/tạo hàng tại POS, bảng giá và ngày phiếu đặt, gộp phiếu thủ công/cọc lineage, giao thiếu và hoàn cọc thật, quyền Staff không lịch sử cọc. Quyết định chi tiết và ca mẫu xem [ADR 0025](../../docs/adr/0025-stage-176-pos-booking.md). Thay đúng phần DEC-PND-007, DEC-169-001, DEC-170-001, DEC-171-001 có liên quan; không tự nghiệm thu.

DEC-176-007: Chủ dự án xác nhận không sửa giá trị tài chính phiếu đã gộp; chỉ sửa thông tin không ảnh hưởng tiền hoặc giao thiếu/kết thúc theo DEC-176-005.

## Chặng 177 — 28/12/2026

DEC-177-001–005: nhập Excel nguyên tử, ảnh/doanh số khách, danh bạ trả/nhận, cờ hạch toán metadata và audit Admin, ma trận báo cáo. Chi tiết [ADR 0026](../../docs/adr/0026-stage-177-import-customer-cashbook.md); không tài chính mới, không tự nghiệm thu.

## Chặng 178 — 29/12/2026

DEC-178-001–005: xác thực lại một lần qua Keycloak, khóa sổ theo ngày Việt Nam, xác thực xuất, OTP/recovery và phiên native. Mặc định tắt; giới hạn Remember Me và phạm vi nghiệm thu xem [ADR 0027](../../docs/adr/0027-stage-178-lock-security.md).
## Chặng 179 — 29/12/2026

DEC-179-001/002: Tuần này theo giờ Việt Nam, giữ 7 ngày qua; hoãn hai chế độ gộp ở Đặt hàng; DEC-179-004/005/006: các tiêu chí báo cáo hoãn hoặc không áp dụng ([ADR 0017](../../docs/adr/0017-report-scope.md)). DEC-179-003: hoãn đúng hai giới hạn native AC-SET-SEC-06, xem lại trước dùng thật ([ADR 0027](../../docs/adr/0027-stage-178-lock-security.md)). Không tự nghiệm thu.
