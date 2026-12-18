# Thiết lập giá · Chặng 64–66

Căn cứ SCR-PRICE-001 (D12, D18, D41–55), ARC-03 và ADR 0002/0016. PR #10 đã merge. Công việc này dùng nhánh riêng, không thay đổi ghi chú nghiệm thu trên main.

| BE-12 / FE-09 | Phạm vi đợt này | Tình trạng |
| --- | --- | --- |
| Bảng giá phụ | Giữ luồng tạo bảng rỗng và hiệu lực HH21, bổ sung xem/lọc theo SKU hoặc tên, trạng thái thành viên và phân trang. | Chặng 65 |
| Thành viên | Thêm **một** SKU + đơn vị đang bán trực tiếp; bảng không có công thức lấy giá chung làm giá cố định lúc thêm. Nếu thiếu giá thì từ chối, không đổi thành 0. Không ghi đè nếu đã là thành viên. | Chặng 65 |
| Giá riêng | Chỉnh giá trực tiếp của thành viên; giữ khác biệt giá 0 và ô trống; kiểm giá đã đọc, ghi nhật ký cùng lần lưu. | Chặng 65 |
| Công thức/membership nâng cao | Công thức cấu hình và áp dụng (nguồn, phép tính, làm tròn, thiếu nguồn), xem trước/xác nhận, thêm toàn bộ kết quả lọc qua mọi trang, gỡ thành viên. Đây là phần chưa triển khai, không xóa khỏi BE-12 và không bật UI giả. BE-12/FE-09 tiếp tục **Đang làm**. | Hoãn sang PR riêng |
| Ngoài phạm vi | D54 sửa/xóa/sao chép/chuyển trạng thái bảng, tích hợp tính giá tại quầy, dữ liệu thật. | Hoãn |

## Giá website

- Bảng phụ chỉ ghi `sale_price_overrides`, độc lập với Bảng giá chung. Không thay giá website, tồn, giá vốn hay chứng từ.
- Theo ADR 0002/0016, website Origin đọc giá Bảng giá chung của SKU ở đơn vị cơ bản. Không tạo thêm cột hoặc đường ghi giá website. Giá chung tiếp tục sửa qua luồng Hàng hóa hiện có; Store cung cấp giá chung mới từ nguồn này.
- Store hiện có hàm đọc dữ liệu giá/tồn cho web, chưa phải API tích hợp Origin. Chặng 66 kiểm hợp đồng nguồn Store; không tuyên bố đã đồng bộ website hay thay đổi kế hoạch cutover.

## Kiểm

[Chặng 66](stage-66-pricing-verification.md) đã kiểm cục bộ quyền Admin/Origin của request ghi, giá 0/giá nguồn thiếu, cạnh tranh thêm/sửa, nhật ký, bảng chưa hiệu lực và nguồn giá/tồn mà Store cung cấp cho web.
