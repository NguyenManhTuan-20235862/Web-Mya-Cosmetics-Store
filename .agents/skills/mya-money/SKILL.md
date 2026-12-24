---
name: mya-money
description: "Triển khai hoặc rà soát tiền của Mya Store: thanh toán, cọc, phiếu thu chi, quỹ, chuyển quỹ, công nợ khách và nhà cung cấp, COD, phí hãng, hoàn tiền, doanh thu, lợi nhuận, dashboard và ba báo cáo."
---

1. **Đọc:** ADR 0013 (thanh toán, COD), 0014 (hủy), 0017 (báo cáo), 0021 (hãng nộp thiếu, chia doanh thu), và `docs-spec/04-business-rules/` các file `cashbook`, `revenue`, `customer`, `supplier`, `report-*`.
2. **Code:** `modules/cashbook`, `modules/parties/*-debt.ts` và `customer-ledger-query.ts`, `modules/delivery/settlement.ts`, `carrier-shortfall.ts`, `modules/financial-proof`, `modules/reports`, `modules/dashboard`.
3. **Thu chi:**
   - Chỉ có tiền mặt và chuyển khoản. Cọc nằm trên phiếu đặt và tự trừ vào hóa đơn; hủy phiếu có cọc thì chi hoàn hoặc ghi lý do giữ cọc.
   - Mỗi lần thu hoặc chi sinh phiếu trong cùng transaction với chứng từ. Khóa quỹ và kiểm số dư trước khi chi.
   - Phiếu không sửa số tiền; sai thì đảo bằng bút toán ngược. Phiếu sinh từ chứng từ thì xử lý ở chứng từ đó.
   - Chuyển quỹ không phải thu nhập hay chi phí.
4. **Công nợ:**
   - Bán thiếu tiền cần khách cụ thể, không dùng Khách lẻ.
   - Số nợ ở danh sách, bộ lọc, hồ sơ và file xuất phải khớp nhau. Khách chưa có số dư đầu kỳ vẫn hiện nợ kèm cờ `debtOpeningVerified`; chỉ để trống khi chứng từ không khớp.
   - Trả hàng nhập khi NCC chưa hoàn tiền thì giảm nợ phải trả, có thể âm.
5. **COD:** là khoản phải thu cho tới khi xác nhận theo từng vận đơn. Phí hãng là phiếu chi riêng. Hãng nộp thiếu thì Admin ghi hãng nợ kèm lý do, không đòi lại khách.
6. **Doanh thu:** ghi theo tiền thực thu. Thu một phần thì chia theo tỷ lệ tiền hàng trên tổng hóa đơn, tính lũy kế rồi lấy hiệu nên thu đủ là khớp đúng từng đồng. Phí giao thu của khách không phải doanh thu. Hoàn tiền trừ doanh thu lúc chi.
7. **Báo cáo:** chỉ đọc; trang, dòng tổng, PDF, Excel dùng chung bộ lọc và quyền. Giá vốn và lợi nhuận chỉ Admin.
8. **Test bắt buộc:**
   - Thu nhiều lần có số lẻ, có cọc, có trả hàng; tổng khớp đúng hóa đơn.
   - Gửi lặp, hai lệnh chi cùng lúc, chi quá số dư.
   - Đối chiếu tổng sổ quỹ, công nợ và báo cáo trên cùng dữ liệu, tạo qua API chứ không chèn thẳng vào bảng.
