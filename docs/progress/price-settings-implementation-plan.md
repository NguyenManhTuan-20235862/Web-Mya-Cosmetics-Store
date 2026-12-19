# Thiết lập giá · Chặng 64–66

Căn cứ SCR-PRICE-001 (D12, D18, D41–55), ARC-03 và ADR 0002/0016. Chủ shop đã nghiệm thu chặng 64–66 ngày 18/12/2026. [PR #11](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/11) đã merge vào `main` tại `1e8f783`.

| BE-12 / FE-09 | Phạm vi đợt này | Tình trạng |
| --- | --- | --- |
| Bảng giá phụ | Giữ luồng tạo bảng rỗng và hiệu lực HH21, bổ sung xem/lọc theo SKU hoặc tên, trạng thái thành viên và phân trang. | Đã nghiệm thu |
| Thành viên | Thêm **một** SKU + đơn vị đang bán trực tiếp; bảng không có công thức lấy giá chung làm giá cố định lúc thêm. Nếu thiếu giá thì từ chối, không đổi thành 0. Không ghi đè nếu đã là thành viên. | Đã nghiệm thu |
| Giá riêng | Chỉnh giá trực tiếp của thành viên; giữ khác biệt giá 0 và ô trống; kiểm giá đã đọc, ghi nhật ký cùng lần lưu. | Đã nghiệm thu |
| Công thức/membership nâng cao | Công thức cấu hình và áp dụng (nguồn, phép tính, làm tròn, thiếu nguồn), xem trước/xác nhận, thêm toàn bộ kết quả lọc qua mọi trang, gỡ thành viên. Đây là phần chưa triển khai, không xóa khỏi BE-12 và không bật UI giả. BE-12/FE-09 tiếp tục **Đang làm**. | Hoãn sang PR riêng |
| Ngoài phạm vi | D54 sửa/xóa/sao chép/chuyển trạng thái bảng, tích hợp tính giá tại quầy, dữ liệu thật. | Hoãn |

## Giá website

- Bảng phụ chỉ ghi `sale_price_overrides`, độc lập với Bảng giá chung. Không thay giá website, tồn, giá vốn hay chứng từ.
- Theo ADR 0002/0016, website Origin đọc giá Bảng giá chung của SKU ở đơn vị cơ bản. Không tạo thêm cột hoặc đường ghi giá website. Giá chung tiếp tục sửa qua luồng Hàng hóa hiện có; Store cung cấp giá chung mới từ nguồn này.
- Store hiện có hàm đọc dữ liệu giá/tồn cho web, chưa phải API tích hợp Origin. Chặng 66 kiểm hợp đồng nguồn Store; không tuyên bố đã đồng bộ website hay thay đổi kế hoạch cutover.

## Checklist nghiệm thu

- [x] **64 · Rà soát.** Đối chiếu SCR-PRICE-001 với HH21 và tách phần nâng cao sang PR riêng.
- [x] **65 · Giá phụ.** Lọc, phân trang, thêm từng SKU theo đơn vị và sửa giá riêng. Đã kiểm giá 0, ô trống, thiếu giá nguồn, bảng chưa hiệu lực, quyền Admin, Origin của yêu cầu ghi và nhật ký.
- [x] **[66 · Hồi quy](stage-66-pricing-verification.md).** Kiểm xung đột, giữ nháp khi tải lỗi, bảo toàn giá chung, giá vốn, tồn, phiếu nhập cũ và nguồn giá Store cung cấp cho web. E2E giá đã chạy trên CI với DB riêng.
- [ ] **BE-12 và FE-09 còn mở.** Công thức, thêm toàn bộ kết quả lọc qua nhiều trang và gỡ thành viên chưa thuộc lần nghiệm thu này.
