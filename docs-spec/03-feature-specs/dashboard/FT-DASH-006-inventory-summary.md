# FT-DASH-006 — Tổng quan tồn kho

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Đặt dưới kết quả bán hàng. Năm chỉ số đã chốt: tổng số lượng tồn kho, số SKU còn hàng (tồn > 0), số SKU sắp hết hàng, số SKU hết hàng và tổng giá trị tồn kho. SKU sắp hết là tập con SKU còn hàng. Phạm vi bộ đếm SKU ngừng kinh doanh, tổng lượng có dấu và thiếu giá vốn chờ DEP-DASH-015.

Hiển thị cảnh báo tồn âm và danh sách **Cần nhập thêm** với tối đa 5 SKU. **Xem tất cả** mở danh sách đầy đủ theo quyền. Bấm chỉ số mở danh sách với bộ lọc tương ứng. Giá trị tồn kho yêu cầu quyền riêng.

Xem [BR-INV](../../04-business-rules/inventory-rules.md).
