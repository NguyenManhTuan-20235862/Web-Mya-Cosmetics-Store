# Chặng 137 · Báo cáo cuối ngày — Hàng hóa
- Dòng chi tiết lấy SKU, tên, giá bán và hệ số lịch sử từ chứng từ; số bán ròng quy về đơn vị cơ sở và gom theo ID hàng, không cộng tổng số lượng giữa SKU.
- POS và giao hàng theo ngày ghi nhận hóa đơn; trả hàng theo ngày ghi nhận phiếu. Chuyển hoàn chỉ trừ lượng tốt đã xác nhận.
- Giá vốn và lợi nhuận gộp chỉ Admin. Giá vốn dùng movement khớp chứng từ, SKU, kho, số lượng và nguồn trả; không thay giá vốn lịch sử bằng giá vốn hiện hành. Thiếu nguồn thì N/A.
- Có lọc đúng mã SKU; áp dụng trước khi tính tổng và xuất. Không thay đổi tồn/chứng từ.
