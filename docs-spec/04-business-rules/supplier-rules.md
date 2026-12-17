# Quy tắc nghiệp vụ Nhà cung cấp — v1.0 giới hạn

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Quy tắc | Nguồn D |
|---|---|---|
| SUP-R01 | Menu đúng 3 mục; đề mục không tương tác. | 01 |
| SUP-R02 | Quick mã/tên/điện thoại; advanced thêm ghi chú. | 08–09 |
| SUP-R03 | Kỳ phát sinh mua; tổng mua theo kỳ, nợ hiện tại độc lập. | 36 thay 10 |
| SUP-R04 | Tổng mua gộp/nợ theo nguồn hợp lệ, công thức tại R30–32. | 11–12,59–61 |
| SUP-R05 | Lọc một nhóm, mỗi NCC tối đa một nhóm. | 13,51 |
| SUP-R06 | Giữ chọn qua trang, xóa khi tìm/lọc. | 37 thay một phần 05 |
| SUP-R07 | Chỉ một inline mở, ba tab. | 06,26–29 |
| SUP-R08 | 18 cột, 6 mặc định, riêng tài khoản và reset. | 15–16 |
| SUP-R09 | Xuất selected hoặc filtered, Excel/CSV, quyền và an toàn dữ liệu. | 03–04,19 |
| SUP-R10 | Xóa, ngừng/kích hoạt và mẫu xuất công nợ Pending; không bật khi thiếu nghiệp vụ. | 17,30–35,58 |
| SUP-R11 | Chỉ tên NCC bắt buộc. | 20 |
| SUP-R12 | Mã tự sinh, bất biến sau tạo. | 21,52 |
| SUP-R13 | Tạo/sửa dùng cùng layout và trường. | 24 |
| SUP-R14 | Validate cơ bản email/phone/tax; giữ leading zero. | 22 |
| SUP-R15 | Phường/Xã phụ thuộc Tỉnh/Thành. | 23 |
| SUP-R16 | Link hóa đơn mở edit/focus đúng nhóm. | 29 |
| SUP-R17 | Modal dùng chung với Nhập hàng, bảo toàn phiếu; hợp đồng gắn NCC còn mở. | 24; thiết kế v0.2 |
| SUP-R18 | Thanh toán một phần/toàn bộ; cash/bank; số tiền dương không vượt nợ. | 38–40 |
| SUP-R19 | Một chứng từ thanh toán và một phiếu chi liên kết, chỉ một biến động giảm nợ. | 41 |
| SUP-R20 | Điều chỉnh tăng/giảm, lý do bắt buộc, chứng từ riêng; không tự phát sinh tiền. | 42,44 |
| SUP-R21 | Chiết khấu giảm nợ, không dòng tiền, không sửa giá vốn/phiếu cũ. | 43,44 |
| SUP-R22 | Sổ công nợ theo chứng từ có dấu; cấm sửa trực tiếp số dư/lịch sử. | 44,61 |
| SUP-R23 | Nợ âm tương lai do ứng trước/hoàn tiền; nhánh thực thi Pending. | 45 |
| SUP-R24 | Chứng từ, nợ, Sổ quỹ liên quan nguyên tử; xác nhận trước giao dịch. | 46–47 |
| SUP-R25 | Sáu lựa chọn lọc loại giao dịch. | 48 |
| SUP-R26 | Nhóm phẳng, tên bắt buộc không trùng, ghi chú tùy chọn. | 49–51 |
| SUP-R27 | Sửa NCC không ảnh hưởng lịch sử/chứng từ/nợ. | 52–53 |
| SUP-R28 | Import XLSX có mẫu; chỉ tạo mới; không ghi đè. | 54–55 |
| SUP-R29 | Validate toàn bộ, lỗi từng dòng, không nhập khi lỗi; cấm nhập nợ trực tiếp. | 56–57 |
| SUP-R30 | Tổng mua = tổng giá trị phải trả phiếu nhập hoàn thành trong kỳ, trước thanh toán/trả. | 59 |
| SUP-R31 | Tổng mua ròng = tổng mua − giá trị phiếu trả hoàn thành trong cùng kỳ. | 60 |
| SUP-R32 | Nợ hiện tại = tổng delta có dấu của chứng từ hợp lệ đến thời điểm xem. | 61 |
| SUP-R33 | Hàng tổng tính trên toàn NCC phù hợp lọc. | 62 |

Chi tiết và ví dụ công thức tại [SCR-PUR-SUP-001](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md) mục 8–10, form tại [SCR-PUR-SUP-002](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md). Nguồn phát sinh mua/trả, công nợ và Sổ quỹ là hợp đồng module nguồn; không tái định nghĩa giá vốn, tồn hoặc doanh thu bán hàng. Không bật nhánh Pending. Kỳ ghi sổ, giá trị phải trả/thuế/giảm giá/chi phí, số dư đầu kỳ, reversal, cap điều chỉnh/chiết khấu, nợ âm, RBAC, import mapping và idempotency vẫn chờ. Các quy tắc phiếu chi không phải đặc tả Sổ quỹ hoàn chỉnh.

## Addendum Trả hàng nhập v1.0
Trả hàng nhập hoàn thành: gross không đổi, net mua trừ R kỳ trả. Signed ledger −R + F, net −O; chỉ phiếu thu cho F đã nhận; cấn nợ không sinh cash. Nợ âm/receivable/reversal Pending. Xem [BR-RET](purchase-return-rules.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Thực chi/thu NCC qua cùng handler, cap và FIFO/manual, không phiếu cho cấn nợ hoặc điều chỉnh không tiền. Không loại chiết khấu thanh toán NCC do loại chức năng phía KH; cap/reversal và nợ âm vẫn Pending. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).
