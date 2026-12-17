# BR-IMP — Danh sách Nhập hàng

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quy tắc | Nguồn |
|---|---|---|
| BR-IMP-01 | Danh sách mới nhất theo ngày tạo; phân trang 20, chọn 10/20/50/100; thứ tự phụ ổn định là yêu cầu kỹ thuật đề xuất. | IMP-D01–02 |
| BR-IMP-02 | Sao riêng tài khoản; sao header lọc phiếu quan trọng; không thay đổi phiếu nghiệp vụ. | IMP-D03–04 |
| BR-IMP-03 | Selection chỉ xuất; giữ qua trang, reset khi tìm/lọc; không bulk cancel. | IMP-D05–06 |
| BR-IMP-04 | Một detail mở; checkbox/sao không tự mở detail (đề xuất UI). | IMP-D07 |
| BR-IMP-05 | 18 cột được phép, 6 mặc định; riêng tài khoản, tối thiểu 1, reset; bỏ Chi nhánh và Số hóa đơn đầu vào. | IMP-D08–10 |
| BR-IMP-06 | Bánh răng, dấu hỏi không bật khi chưa có đặc tả. | IMP-D11 |
| BR-IMP-07 | Trạng thái mặc định DRAFT/RECEIVED; rỗng = tất cả; không mặc định loại trừ CANCELLED nếu bỏ hết. | IMP-D12–13 |
| BR-IMP-08 | Ngày nhập là trường lọc; mặc định tháng này, preset common + tùy chỉnh; ngày tạo dùng sắp xếp, không dùng thay ngày nhập. | IMP-D14–16 |
| BR-IMP-09 | Người tạo/người nhập độc lập; OR trong một bộ lọc, AND giữa hai bộ lọc (đề xuất triển khai); nhân viên inactive vẫn lọc được. | IMP-D17–18 |
| BR-IMP-10 | Quick mã phiếu; advanced AND các trường; mã/tên OR; không phân biệt hoa thường, dấu; mỗi phiếu một kết quả. | IMP-D19–20 |
| BR-IMP-11 | Thu gọn giữ điều kiện, không reset ngầm; áp dụng bằng Tìm kiếm. | IMP-D21 |
| BR-IMP-12 | Người tạo tự động, bất biến; người nhập mặc định người tạo, ngày nhập và người nhập sửa ở DRAFT. | IMP-D22–24 |
| BR-IMP-13 | RECEIVED khóa dữ liệu hàng, số lượng, giá và tài chính; metadata ngày/người nhập cũng chỉ được sửa ở DRAFT; chỉ ghi chú được sửa nếu có quyền và audit. | IMP-D23–26 |
| BR-IMP-14 | Click NCC/SKU mở đúng thực thể, kiểm quyền đích; không dùng tên làm định danh. | IMP-D27–28 |
| BR-IMP-15 | Tìm dòng theo mã/tên chỉ lọc hiển thị, tổng không đổi; giá nhập 0 hợp lệ, không đánh đồng với thiếu giá. | IMP-D29–30 |
| BR-IMP-16 | Thiết lập giá và icon thẻ giá Pending, không bật khi chưa có chứng cứ. | IMP-D31–32 |
| BR-IMP-17 | DRAFT không có biến động tồn/giá vốn/nợ; RECEIVED có theo hợp đồng nguồn; CANCELLED giữ lịch sử. | IMP-D33–35 |
| BR-IMP-18 | DRAFT có thể hủy sau xác nhận; RECEIVED không cho hủy trong baseline này. | IMP-D36–37 |
| BR-IMP-19 | Mã phiếu tự sinh duy nhất, bất biến sau lưu; không ghi một phần các nguồn liên quan. | IMP-D38–39 |
| BR-IMP-20 | Sao chép tạo bản nháp mới NCC/dòng hàng; không sao mã, thanh toán; không post tồn, nợ, giá vốn. | IMP-D40 |
| BR-IMP-21 | Mở phiếu theo trạng thái; lưu chỉ trường được phép; kiểm tra server ngoài UI. | IMP-D41–42 |
| BR-IMP-22 | Trả hàng chỉ từ RECEIVED còn lượng được phép trả; công thức lượng đủ điều kiện chờ module trả. | IMP-D43 |
| BR-IMP-23 | Xuất Excel/CSV: chọn thì xuất đúng ID, không chọn thì toàn bộ tập lọc; chi tiết là phiếu đang xem (đề xuất theo common); mẫu/loại dropdown Pending. | IMP-D44 |
| BR-IMP-24 | In tem mã Pending; in chứng từ trong phạm vi nhưng mẫu Pending, không tự giả mẫu. | IMP-D45–46 |

Xem [spec](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [Inventory](inventory-rules.md), [Supplier](supplier-rules.md), [Pricing](pricing-rules.md). Các hợp đồng nguồn chưa đóng; không thay đổi các BR trước.

**Bổ sung IMP2-D39:** Cần trả NCC là P trước thanh toán, hàng tổng chỉ cộng RECEIVED trong tập lọc toàn trang; loại DRAFT/CANCELLED. Không thay đổi BR-IMP-01–24; xem [nguồn IMP-002](purchase-receipt-create-rules.md).

## Addendum Trả hàng nhập v1.0
Liên kết Trả hàng từ phiếu RECEIVED đủ lượng trả mở form tự liên kết nguồn; không tự cho trả vượt tồn/nguồn. Hủy phiếu nhập hoàn thành tiếp tục Pending. Xem [BR-RET](purchase-return-rules.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Phiếu chi liên kết nguồn, không sửa tiền đã ghi trực tiếp. Hủy cần kiểm tra nguồn và hoàn tác nguyên tử; không bật hủy tài chính chưa chốt. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).
