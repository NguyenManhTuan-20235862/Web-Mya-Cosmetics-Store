# Báo cáo hợp nhất docs-spec v1.1 — Mya Cosmetics

**05/12/2026 · CONSOLIDATION CANDIDATE — chưa phải baseline đầy đủ / production-ready.**

## Kết quả 4 công việc

| Công việc | Kết quả | Giới hạn |
|---|---|---|
| Hợp nhất nguồn | 291 file baseline + 3 file patch Mẫu in; 33 Screen Spec Markdown | Thiếu file chi tiết 11 trang Thiết lập (765 đề xuất xác nhận trong chat) |
| Sửa liên kết & index | Sửa 17 lượt đường dẫn trong đoạn trích register, kiểm CRC và link tương đối đến file; cập nhật module/screen/feature, decision/dependency/changelog | Không kiểm anchor, URL ngoài hoặc link HTML |
| Chuẩn hóa liên module | 12 hợp đồng tổng hợp từ SFB và PRINT; có nguồn, gate | Không tự chốt kỹ thuật, không override nguồn Thiết lập chưa đọc |
| Triage Pending | 439 lượt dòng nguồn và nguồn thiếu, giữ nguyên trạng thái | Có dòng trùng/lịch sử, không phải số dependency độc lập; chưa kiểm kê các nguồn chưa có |

## Kiểm chứng

- 300 file ZIP; 8 file baseline quản lý/link cập nhật; 3 file patch giữ nguyên; 6 file quản lý bổ sung; 0 file xóa. Tất cả screen specs baseline và patch nguyên byte.
- 32 màn có baseline giới hạn, RET-002 Draft v0.2. Tất cả G01–G10 giữ Pending. Không kiểm thử app, không truy cập ổ D, không chỉnh mã nguồn hay dữ liệu thật.
- 10 loại mẫu in, gồm Phiếu kiểm kho; 85 quyết định nguồn, 12 Pending.
- Đếm đường dẫn tương đối kể cả trong đoạn trích code fence (không phải tất cả là hyperlink clickable). Link trước sửa: 1484; lỗi 17. Link sau hợp nhất: 1559; lỗi 0 (cơ chế kiểm đường dẫn file Markdown).

## Sửa đường dẫn

| Cũ | Mới |
|---|---|
| `purchase-final-review-v1.0.md` | `../07-management/purchase-final-review-v1.0.md` |
| `invoice-final-review-v1.0.md` | `../07-management/invoice-final-review-v1.0.md` |
| `booking-list-review-v1.0.md` | `../07-management/booking-list-review-v1.0.md` |
| `shipment-final-review-v1.0.md` | `../07-management/shipment-final-review-v1.0.md` |
| `cashbook-integration-register.md` | `../07-management/cashbook-integration-register.md` |
| `report-daily-integration-register.md` | `../07-management/report-daily-integration-register.md` |
| `report-sales-integration-register.md` | `../07-management/report-sales-integration-register.md` |
| `report-booking-integration-register.md` | `../07-management/report-booking-integration-register.md` |
| `report-goods-integration-register.md` | `../07-management/report-goods-integration-register.md` |
| `report-customer-integration-register.md` | `../07-management/report-customer-integration-register.md` |
| `report-supplier-integration-register.md` | `../07-management/report-supplier-integration-register.md` |
| `report-employee-integration-register.md` | `../07-management/report-employee-integration-register.md` |
| `report-module-final-review-v1.0.md` | `../07-management/report-module-final-review-v1.0.md` |
| `report-sales-integration-register.md` | `../07-management/report-sales-integration-register.md` |
| `../../../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md` | `../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md` |
| `../../../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md` | `../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md` |
| `../../../07-management/supplier-decisions-dependencies.md` | `../07-management/supplier-decisions-dependencies.md` |

## Điểm chặn và bước tiếp theo

1. Nhập đủ file nguồn 11 trang đã duyệt từ thư mục thực tế. Không cần gửi thêm ảnh Pending, không hỏi lại 765 đề xuất.
2. Đối chiếu canonical role, precision, Khóa sổ, bảo mật, phí, COD với nguồn Thiết lập; giữ quyết định đã duyệt.
3. Giữ RET-002 Draft, G01–G10 và các gate nguồn cho đến khi có hợp đồng/test tương ứng. Có thể chuẩn bị Technical Design trên baseline giới hạn, chưa bật nghiệp vụ ghi thực.

Không tự tuyên bố đã hợp nhất đầy đủ hay nghiệm thu sản phẩm.
