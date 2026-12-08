# User flow — Báo cáo nhân viên

**Luồng:** mở báo cáo → backend kiểm quyền → áp dụng scope và bộ lọc → lấy sự kiện hợp lệ → gom theo ID hoặc ID × SKU/ĐVT → tổng hợp → trả snapshot dữ liệu → biểu đồ/bảng → mở chi tiết hoặc xuất nếu có quyền. Đổi filter tạo snapshot mới; lỗi không dùng dữ liệu cũ như dữ liệu mới.

**Read model đề xuất (không phải schema DB đã chốt):** report basis, from/to, generatedAt, authorizedSellerIds, sellerId, sellerDisplay, salesAmount, returnAmountSigned, netRevenue, costNet nullable, grossProfit nullable, margin nullable, saleQty/returnQty theo đơn vị, dataQuality, sourceEventIds; các dữ liệu nhạy cảm bị loại bỏ theo quyền ở backend. Không persist báo cáo thành chứng từ.

- Đổi mối quan tâm: giữ filter tương thích; cảnh báo filter không áp dụng.
- Mở chi tiết: check scope/field, trả dòng nguồn thuộc snapshot, không quyền thì không lộ.
- Xuất: report mode → kiểm quyền → toàn tập snapshot → tải/in; lỗi xuất không thay kết quả; hủy in không mutation.
- Không dữ liệu → Empty; thiếu cost → N/A; lỗi → Error; thiếu quyền → Forbidden.
