# Review danh sách Trả hàng v1.0 giới hạn

- 9 ảnh, 77/77 quyết định xác nhận (bao gồm hoãn), 11 nhóm chức năng, 16 BR, 45 cặp AC/TC chưa thực thi. Chỉ RET-001; RET-002 chờ ảnh; chưa Final Review toàn Trả hàng.
- 24 cột gốc, 22 cột trong scope, 10 mặc định tham chiếu (cột shipping chờ nguồn). Hai tab Thông tin/Lịch sử thanh toán; không tái mở lịch sử Hóa đơn. Không đối tác/kênh bán/chi nhánh.
- Hóa đơn gốc, snapshot giá ròng, trả từng phần theo dòng nguồn, cấn nợ hóa đơn gốc trước, thực chi mới sinh phiếu chi; không nhập kho trước khi nhận hàng đủ điều kiện và từng xuất. Cost lịch sử khác giá hoàn; Giá nhập lại UI chưa rõ. Không đổi giá bán/giá nhập cuối.
- Revenue rule được làm rõ theo D66–67: khoản nợ chưa thu được cấn trừ không phải refund cash; chỉ phần tiền hàng thực hoàn đủ điều kiện giảm doanh thu một lần. Không thay logic cọc Đặt hàng hoặc trả hàng nhập.
- Chưa có luồng tạo, trạng thái chi tiết, phí/VAT/COD, hàng lỗi, cancel đã trả, refund-only/quick/chuyển hoàn, phân quyền, nguồn thanh toán, inventory negative cost, mẫu, concurrency. Không bật nghiệp vụ chưa chốt.
- Diễn giải kỹ thuật thêm: cap giá trị lũy kế, version check/khóa, tách sự kiện, thiếu nguồn không giả 0; được đánh dấu đề xuất kỹ thuật và release gate.

[Spec](../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [BR](../../04-business-rules/sales-return-rules.md) · [AC/TC](../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md) · [Dependency Register](../dependency-register.md)
