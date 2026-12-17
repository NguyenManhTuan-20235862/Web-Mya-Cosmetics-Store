---
name: mya-sales-order
description: Triển khai hoặc rà soát luồng bán của Mya: phiếu đặt (gồm đơn web), hóa đơn/POS, vận đơn, giao hàng, chuyển hoàn, trả hàng bán, thanh toán, cọc, COD, công nợ khách, Sổ quỹ và hủy chứng từ.
---

1. Đọc ADR 0005, 0006, 0013, 0014, 0015 (phần Đơn hàng, Giao hàng, Khách hàng), 0018 (giảm giá, sửa hóa đơn, thao tác ẩn), Screen Spec ORD-BOOK/INV/SHIP/DEL/RET-001, CUS-001, CASH-001 và business rule tương ứng trong `docs-spec/04-business-rules/`. RET-002 đã hoãn.
2. Luồng hàng:
   - Phiếu đặt không giữ tồn. Hóa đơn từ phiếu đặt chuyển toàn bộ phần chưa xử lý.
   - Hóa đơn giao hàng tự sinh vận đơn. Xuất kho tại "Đã lấy hàng" qua module inventory (skill `mya-stock-transaction`).
   - Chuyển hoàn chỉ nhập lại lượng nhận về còn bán được; phần thiếu/hỏng ghi trên vận đơn (DEC-SET-004).
   - Chỉ bán SKU đang kinh doanh, đơn vị bật Bán trực tiếp.
   - Không có Kênh bán, Thu khác, báo giá.
3. Luồng tiền:
   - **Phương thức:** tiền mặt và chuyển khoản. Mỗi lần thu sinh phiếu thu PT trong cùng transaction.
   - **Trả thiếu:** thành nợ khách, bắt buộc khách cụ thể.
   - **Cọc:** cọc trên phiếu đặt tự trừ vào hóa đơn.
   - **COD:** là nợ khách cho tới khi xác nhận thủ công theo vận đơn. Phí hãng trừ khi xác nhận thì tự sinh PC.
   - **Phí giao hàng thu khách:** là dòng riêng, không tính doanh thu.
   - Phiếu tiền không sửa số tiền.
4. Hủy theo ma trận ADR 0014:
   - Hóa đơn chỉ hủy khi chưa xuất kho, chỉ Admin, kèm hủy vận đơn, xóa nợ/COD và lập PC hoàn bắt buộc.
   - Hủy hóa đơn từ phiếu đặt thì phiếu đặt mở lại.
   - Staff chỉ hủy chứng từ của mình khi chưa phát sinh kho, tiền hay nợ. Bắt buộc lý do và audit.
5. Mọi lệnh ghi có idempotency key. Thay đổi phiếu đặt, hóa đơn hoặc vận đơn của đơn web phát sự kiện outbox (skill `mya-origin-integration`). Kiểm thử bằng PostgreSQL `_test`, gồm gửi lặp, tranh chấp tồn khi xuất, và mỗi ô "Không" của ma trận hủy bị chặn ở API (409/403).
