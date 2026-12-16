# Final Review module Mua hàng v1.0 — Functional Baseline giới hạn

Ngày 02/12/2026. Phạm vi menu đã được xác nhận chỉ có Nhà cung cấp, Nhập hàng và Trả hàng nhập; không có trang hóa đơn đầu vào/mua dịch vụ. Các đề mục không click. 6 đặc tả logic, 3 mục menu. Tổng 218 quyết định (62 NCC + 46 danh sách nhập + 42 lập nhập + 68 trả hàng), gồm quyết định hoãn, không phải 218 tính năng đã thực thi. 36 ảnh tham chiếu (11+9+4+12).

## 1. Baseline và truy vết
- [NCC danh sách](../../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md)
- [NCC modal](../../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md)
- [Nhập danh sách](../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md)
- [Lập nhập](../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md)
- [Trả danh sách](../../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md)
- [Lập trả](../../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md)
- [AC/TC Trả hàng](../../06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md)
- [Dependency Register](../dependency-register.md)

## 2. Rà soát chéo nghiệp vụ
| Hợp đồng | Kết quả review chức năng | Phần còn mở |
|---|---|---|
| Product/Inventory | Nhập + lượng cơ bản, trả − lượng cơ bản snapshot; một SKU vật lý; aggregate nhiều đơn vị; không cho post trả vượt tồn | precision, kho âm, nhập bù, hồi tố, race và thẻ kho |
| Giá vốn | Nhập bình quân gia quyền; trả xuất cost hiện tại, R theo giá ròng gốc; theo dõi chênh R−K, không hồi tố | policy zero-stock cost, định giá tồn âm, variance/accounting |
| Price | Nhập cập nhật last purchase, zero khác null; trả không đổi last purchase; không đổi bảng giá | API, reversal |
| NCC | Gross mua P, net mua P−R theo kỳ; ledger nhập +P−payment; trả −R+F, net −O; không trừ hai lần | opening balance, nợ âm, receivable, adjustment/discount cap, hủy |
| Sổ quỹ | Phiếu chi khi trả NCC thực tế; phiếu thu khi NCC hoàn thực tế; không tạo với 0; link nguồn, chống trùng | tài khoản quỹ, đối soát, reversal, RBAC, atomic kỹ thuật |
| Dashboard | Tồn cập nhật qua Inventory; tiền NCC hoàn không phải doanh thu bán hàng | Activity mapping, dữ liệu báo cáo, kiểm thử |
| Nhập ↔ Trả | Một nguồn RECEIVED; residual theo dòng gốc; partial return, tổng value không vượt nguồn; không trả vượt tồn vật lý | Hủy completed, UI inline, màn chọn nguồn chi tiết |

## 3. Release gates
Chốt functional baseline giới hạn; không production-ready. Không bật hủy chứng từ hoàn thành, trả không nguồn, trả hồi tố, NCC còn phải hoàn sau post, tồn âm hoặc nhánh chưa được đặc tả. Không coi các popup do thiết kế đề xuất là bằng chứng hành vi KiotViet. Cần Technical Design (atomic/idempotency, khóa nguồn/kho/nợ, tiền/quỹ, precision, audit, RBAC), migration, test integration/financial reconciliation và UAT trước phát hành. Chưa chạy test ứng dụng. Không sửa mã nguồn hay máy người dùng.

## 4. Kiểm tra tài liệu
Các đặc tả trước được bảo toàn; bổ sung liên kết và addendum nghiệp vụ tại các tài liệu chung. Kiểm tra ZIP và liên kết nội bộ được thực hiện khi đóng gói; xem kết quả thực tế trong phản hồi bàn giao. Không đổi trạng thái các dependency kỹ thuật cũ chỉ vì có hợp đồng chức năng mới.
