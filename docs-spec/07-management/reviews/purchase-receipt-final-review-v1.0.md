# Final Review — Nhập hàng v1.0 (danh sách + lập phiếu)

**Ngày 02/12/2026. Kết luận: Functional Baseline v1.0 giới hạn, không nghiệm thu production.** 46 quyết định danh sách + 42 quyết định lập phiếu đã được người dùng xác nhận (bao gồm quyết định hoãn); 9 + 4 ảnh tham chiếu. Trả hàng nhập chưa đặc tả; không chốt toàn module Mua hàng.

## 1. Phạm vi và nguồn chuẩn

| Màn hình | Feature | BR | AC/TC | Trạng thái |
|---|---:|---:|---:|---|
| [SCR-PUR-IMP-001](../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) | 11 | 24 | 26 | Baseline danh sách, bổ sung D39 |
| [SCR-PUR-IMP-002](../../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) | 9 | 42 | 29 | Baseline chức năng giới hạn |

## 2. Rà soát chéo

| Quan hệ | Kết luận đặc tả | Giới hạn |
|---|---|---|
| Product / đơn vị bán | Mã đơn vị ổn định, hệ số snapshot, cùng một tồn vật lý; khác đơn vị tách dòng nhưng tổng hợp theo SKU | Precision số lượng, thay đổi đơn vị, xác thực quyền cần kỹ thuật |
| Inventory / Kiểm kho / Dashboard | Post một biến động nhập theo SKU, giá vốn bình quân di động với tồn không âm; không sửa snapshot kiểm kho hoặc doanh thu bán | Tồn âm chặn post toàn phiếu; chưa có chính sách nhập bù/replay |
| Pricing | Giá nhập cuối = V_in/Q_in theo SKU, 0 hợp lệ; quy đổi khi đọc; không đổi giá bán tự động | Nguồn dữ liệu hợp lệ sau reversal, trả hàng và API |
| Nhà cung cấp | Tổng mua lấy P của phiếu hoàn thành theo kỳ; ledger tăng P, giảm M; nợ hiện tại không lấy từ tổng danh sách | Trả hàng, hoàn tiền, số dư đầu kỳ, hủy và phân bổ thanh toán |
| Sổ quỹ | Một phiếu chi liên kết nếu M>0, không chi trùng, không chi khi M=0 | Chưa đặc tả/kiểm thử Sổ quỹ, tài khoản, quỹ, rollback liên hệ thống |
| Danh sách | Cần trả NCC là P trước thanh toán; hàng tổng chỉ RECEIVED thuộc tập lọc; không lấy nợ NCC thay thế | Kiểm thử query; copy trường chi tiết và mẫu export còn mở |
| Vòng đời | Draft không post; hoàn thành có xác nhận, atomicity/idempotency; RECEIVED khóa ngoại trừ note có quyền/audit | Hủy RECEIVED và Trả hàng nhập Pending; không xóa lịch sử |

## 3. Ví dụ đối soát số học (kiểm tra đặc tả, không phải test ứng dụng)

- T=1.900.000, H=190.000 ⇒ P=1.710.000. Phân bổ 90.000 + 100.000 = 190.000; nhập ròng 810.000 + 900.000 = 1.710.000. Trả 600.000 ⇒ tăng nợ 1.110.000; một phiếu chi 600.000.
- Tồn 20 đơn vị × 75.000, nhập 10 đơn vị cơ bản trị giá 810.000 ⇒ tồn 30, giá vốn 77.000, giá nhập cuối 81.000. Không phát sinh giá bán mới.
- Thùng 12 đơn vị giá 120.000 và 3 đơn vị lẻ giá 12.000 ⇒ lượng cơ bản 15, giá trị 156.000, giá nhập cuối 10.400.
- Phiếu giá ròng 0: số lượng dương vẫn nhập kho; P=M=0, không tạo phiếu chi, giá nhập cuối 0 không phải null. Chi tiết ledger 0 chưa chốt.

## 4. Điều kiện trước triển khai

1. Chốt nguồn Inventory, Pricing và precision/rounding ở Technical Design; bảo toàn snapshot, chống ghi trùng và đồng thời; không hồi tố tự động.
2. Chốt Trả hàng nhập, Sổ quỹ, ledger NCC, RBAC và audit; kiểm tra rollback liên nguồn. Không mở hủy RECEIVED, định giá tồn âm, thuế/chi phí, hoàn tiền trước khi có quy tắc.
3. UI thiếu ảnh (icon, popup, picker, mẫu in/export/import, xác nhận) giữ Pending. Các thao tác đã chốt nghiệp vụ có thể đặc tả theo thiết kế shop, không khẳng định KiotViet.
4. Thực thi 55 cặp AC/TC liên màn hình và kiểm thử liên module; hiện chỉ là thiết kế, không đánh dấu pass. Xem [AC/TC lập phiếu](../../06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md) và [AC/TC danh sách](../../06-testing/mua-hang/nhap-hang/purchase-receipt-list-ac-tc.md).

**Kết luận:** có thể chuyển sang đặc tả Trả hàng nhập. Không sửa code hoặc máy người dùng. [Dependency Register](../dependency-register.md).
