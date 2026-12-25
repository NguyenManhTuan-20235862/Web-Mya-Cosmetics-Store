# BR-INV — Quy tắc Hóa đơn chính

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Nguồn chuẩn: [SCR-ORD-INV-001](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md). INV-D01–60 đã xác nhận; các mục có phần Pending không được bật.

| ID | Quyết định đã xác nhận | Phạm vi mở |
|---|---|---|
| INV-D01 | Menu chỉ 5 mục Đặt hàng, Hóa đơn, Trả hàng, Vận đơn, Quản lý giao hàng; Đặt hàng danh sách đã phân tích (BOOK-001); tạo/xử lý Pending. | Confirmed (cập nhật trạng thái) |
| INV-D02 | Sắp xếp ngày tạo mới nhất trước. | Confirmed |
| INV-D03 | Phân trang mặc định 20; 10/20/50/100. | Confirmed |
| INV-D04 | Sao lưu riêng theo tài khoản. | Confirmed |
| INV-D05 | Sao tiêu đề lọc phiếu đã đánh dấu. | Confirmed |
| INV-D06 | Checkbox chỉ phục vụ xuất; không hủy hàng loạt. | Confirmed |
| INV-D07 | Giữ selection qua trang; xóa khi đổi tìm kiếm hoặc lọc. | Confirmed |
| INV-D08 | Chỉ một chi tiết inline mở tại một thời điểm. | Confirmed |
| INV-D09 | Cấu hình cột theo tài khoản, tối thiểu một cột, khôi phục mặc định. | Confirmed |
| INV-D10 | Menu ba chấm toolbar Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D11 | Bánh răng, dấu hỏi Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D12 | Thời gian mặc định Tháng này. | Confirmed |
| INV-D13 | Lọc theo ngày bán; bộ lọc thời gian chung. | Confirmed |
| INV-D14 | Giao hàng/Không giao hàng, mặc định cả hai. | Confirmed |
| INV-D15 | Trạng thái hóa đơn: Đang xử lý, Hoàn thành, Không giao được, Đã hủy. | Confirmed |
| INV-D16 | Mặc định Đang xử lý và Hoàn thành. | Confirmed |
| INV-D17 | Trạng thái trả hàng: Có/Không; mặc định cả hai. | Confirmed |
| INV-D18 | Có trả hàng khi có ít nhất một phiếu trả đã hoàn thành. | Confirmed |
| INV-D19 | Không chọn trạng thái trong nhóm checkbox nghĩa là không giới hạn nhóm đó. | Confirmed |
| INV-D20 | Bộ lọc trạng thái giao hàng dạng cây nhiều lựa chọn. | Confirmed |
| INV-D21 | Bỏ lọc Đối tác giao hàng. | Confirmed |
| INV-D22 | Thời gian giao hàng mặc định Toàn thời gian; mốc thời gian nguồn Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D23 | Khu vực giao hàng dùng chung nguồn địa chỉ Khách hàng. | Confirmed |
| INV-D24 | Phương thức thanh toán lọc theo phương thức thực tế sử dụng. | Confirmed |
| INV-D25 | Người tạo, Người bán độc lập, chọn nhiều. | Confirmed |
| INV-D26 | Nhân viên ngừng hoạt động vẫn có trong lọc lịch sử, có nhãn. | Confirmed |
| INV-D27 | Bảng giá chung và phụ, gồm bảng hết hiệu lực nếu có lịch sử. | Confirmed |
| INV-D28 | Bỏ lọc Kênh bán. | Confirmed |
| INV-D29 | Giữ Phí Ship, Phí Ship qua ĐVVC, Phí Thu COD; công thức Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D30 | Chọn nhóm cha chọn toàn bộ trạng thái con. | Confirmed |
| INV-D31 | Chọn một phần con hiển thị trạng thái cha indeterminate. | Confirmed |
| INV-D32 | Chỉ cập nhật lọc cây khi Áp dụng. | Confirmed |
| INV-D33 | Vòng đời giao hàng Pending Vận đơn/Quản lý giao hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D34 | Tìm nhanh theo mã hóa đơn. | Confirmed |
| INV-D35 | Tìm nâng cao 7 trường; mã đặt hàng chờ Đặt hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D36 | Không phân biệt hoa thường, hỗ trợ tiếng Việt không dấu. | Confirmed |
| INV-D37 | AND giữa trường, OR giữa mã/tên/điện thoại trong một trường. | Confirmed |
| INV-D38 | Thu gọn giữ giá trị điều kiện. | Confirmed |
| INV-D39 | Bỏ cột Chi nhánh. | Confirmed |
| INV-D40 | Bỏ cột Kênh bán và trường chỉnh sửa Kênh bán trong chi tiết. | Confirmed |
| INV-D41 | Bỏ cột Đối tác giao hàng; giữ dữ liệu tham chiếu giao hàng khi cần. | Confirmed |
| INV-D42 | Giảm thuế, Mã đối soát, Mã đặt hàng giữ dependency, chưa bật. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D43 | Hàng tổng toàn tập lọc hợp lệ, không giới hạn trang; không cộng hóa đơn hủy vào chỉ số tài chính. | Confirmed |
| INV-D44 | Thay bằng đúng hai tab Thông tin/Lịch sử giao hàng theo yêu cầu mới. | Superseded — phạm vi v1.0.1 |
| INV-D45 | Lịch sử thanh toán loại khỏi UI, không xóa dữ liệu tài chính/audit. | Superseded — ngoài phạm vi UI |
| INV-D46 | Lịch sử chiết khấu loại khỏi UI, không xóa dữ liệu tài chính/audit. | Superseded — ngoài phạm vi UI |
| INV-D47 | Quyền xem tab kiểm soát UI và API. | Confirmed |
| INV-D48 | Click mã khách/hàng mở đối tượng tương ứng nếu có quyền. | Confirmed |
| INV-D49 | Người tạo tự động ghi nhận, bất biến. | Confirmed |
| INV-D50 | Người bán/ngày bán quyền sửa theo trạng thái, chờ tạo hóa đơn. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D51 | Bảng giá đã sử dụng là snapshot, không tự tính lại giá lịch sử. | Confirmed |
| INV-D52 | Khối giao hàng mở rộng/thu gọn; trường chi tiết chờ ảnh. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D53 | Lịch sử giao hàng chỉ đọc, thời gian, mã vận đơn, người tạo, trạng thái. | Confirmed |
| INV-D54 | Hủy Pending chính sách tồn, thanh toán, công nợ, giao hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D55 | Sao chép giao dịch mới từ khách và hàng; không sao chép mã hóa đơn, thanh toán, vận đơn cũ. | Confirmed |
| INV-D56 | Chỉnh sửa chờ màn tạo hóa đơn để chốt trường theo trạng thái. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D57 | Lưu chỉ trường được phép sửa, kiểm quyền và audit. | Confirmed |
| INV-D58 | Trả hàng liên kết hóa đơn gốc; giới hạn lượng theo module Trả hàng. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D59 | In trong phạm vi; mẫu Pending. | Có phần Pending; không bật khi thiếu hợp đồng |
| INV-D60 | Tạo QR Pending mục đích, dữ liệu và hành vi. | Có phần Pending; không bật khi thiếu hợp đồng |

[Doanh thu](revenue-rules.md) và [Thiết lập giá](pricing-rules.md) không bị thay đổi.

## Liên kết phiếu đặt
BOOK-D102: hóa đơn từ phiếu đặt có tham chiếu nguồn; mã đặt hàng được xác định ở mức hợp đồng dữ liệu, UI tìm/lọc/cột phụ thuộc nghiệm thu nguồn. In lại hóa đơn sau hủy/lỗi in theo BOOK-D114; không hoàn tác giao dịch. [BOOK-003](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md).

## Liên kết Trả hàng bán — SRET-D46–70

INV-D18/58: cờ Có trả hàng theo phiếu trả hoàn thành, giới hạn lượng theo dòng nguồn; giữ snapshot hóa đơn và link phiếu trả có quyền. Thanh toán/nhận hàng trả độc lập, chi tiết trạng thái hoàn thành còn Pending. Không mở lại hai tab lịch sử tài chính của Hóa đơn. [RET-001](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md)

## Liên kết Vận đơn — SHIP-D36,78–82

Lịch sử giao hàng dùng sự kiện nguồn chung, không tạo state độc lập. Mapping sang trạng thái hóa đơn Pending. Không tái mở tab Lịch sử thanh toán và Lịch sử chiết khấu đã loại khỏi UI. [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Chi tiết chứng từ có liên kết tài chính đúng quyền, không khôi phục hai tab tài chính đã loại. Phiếu tiền không sửa trực tiếp; hủy theo gate nguồn. Hợp đồng tài chính còn mở không được bật. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Hóa đơn giao được Staff xem/in nếu có quyền và phạm vi vận đơn tương ứng; in thêm invoice.print, ngoài phạm vi 404. Không mở quyền tài chính Admin.
