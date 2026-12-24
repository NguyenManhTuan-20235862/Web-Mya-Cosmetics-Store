---
name: mya-sales-order
description: "Triển khai hoặc rà soát luồng bán của Mya Store: phiếu đặt (gồm đơn web), hóa đơn và POS, vận đơn, giao hàng, chuyển hoàn, trả hàng bán, giảm giá, người bán, sửa và hủy chứng từ."
---

Phần thu chi, công nợ, COD và doanh thu dùng thêm skill `mya-money`; phần xuất nhập kho dùng `mya-stock-transaction`.

1. **Đọc:** ADR 0005, 0014, 0018, 0021, Screen Spec và business rule của màn (`booking`, `invoice-*`, `shipment`, `delivery`, `sales-return`). Trả nhanh không hóa đơn (ORD-RET-002) đã hoãn.
2. **Code:** `modules/booking`, `modules/sales`, `modules/delivery`, `modules/document-metadata` (ghi chú, người nhận, sao chép), `modules/document-seller`.
3. **Luồng hàng:**
   - Phiếu đặt không giữ tồn. Lập hóa đơn từ phiếu đặt chuyển toàn bộ phần chưa xử lý.
   - Hóa đơn quầy xuất kho ngay. Hóa đơn giao tự sinh vận đơn, xuất kho lúc "Đã lấy hàng".
   - Chỉ bán SKU đang kinh doanh, đơn vị bật Bán trực tiếp. Không có Kênh bán, Thu khác, báo giá.
4. **Giảm giá:** theo dòng và toàn phiếu; giảm toàn phiếu phân bổ vào dòng, phần dư dồn dòng cuối. Staff được giảm trên phiếu đặt; tại quầy chỉ Admin.
5. **Sửa sau khi lập:** chỉ ghi chú, người bán, người nhận, ngày giao dự kiến. Người nhận và ngày giao chỉ sửa trước khi lấy hàng. Dòng hàng, giá và tiền không sửa. Mọi lần sửa có version và audit.
6. **Người bán:** Staff chọn khi lập, sau đó chỉ Admin sửa. Trả hàng tính cho người bán của chứng từ gốc. Chứng từ cũ thiếu dữ liệu ghi "Chưa ghi nhận".
7. **Trả hàng:** không vượt lượng đã bán trừ đã trả. Đơn giao phải đối soát hết COD, hoặc Admin đã ghi hãng nợ, mới nhận trả.
8. **Hủy theo ma trận ADR 0014:** hóa đơn chỉ hủy khi chưa xuất kho, chỉ Admin, kèm hủy vận đơn, xóa nợ/COD và chi hoàn tiền đã thu; phiếu đặt gốc mở lại. Staff chỉ hủy chứng từ của mình khi chưa phát sinh kho, tiền hay nợ. Bắt buộc có lý do. Mỗi ô "Không" trong ma trận phải bị API chặn.
9. **Đơn web:** mọi thay đổi trạng thái phát sự kiện (skill `mya-origin-integration`).
10. **Test:** gửi lặp, hai người bán món cuối, phạm vi Staff, trả nhiều lần, hủy sai trạng thái.
