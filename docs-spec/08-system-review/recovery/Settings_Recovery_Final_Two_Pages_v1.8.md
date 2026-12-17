# Báo cáo hoàn thiện nguồn Thiết lập — Mya Cosmetics v1.8

**06/12/2026 · Baseline chức năng giới hạn, đủ văn bản quyết định Thiết lập theo nguồn hiện có.** Không phải xác nhận toàn bộ session đã audit độc lập hoặc production-ready.

## 1. Phục hồi hai trang cuối

| Trang | Quyết định | Pending | Spec | TXT gốc |
|---|---:|---:|---|---|
| Quản lý tiền tệ | 60 | 5 | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | [Nguồn TXT](../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-tien-te-source.txt) |
| Quản lý người dùng | 90 | 10 | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | [Nguồn TXT](../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-nguoi-dung-source.txt) |

Tổng 150 quyết định và 15 Pending nguyên văn: 10 USER thay bản tóm lược, 5 CURRENCY bổ sung. Các đoạn trạng thái Draft trong TXT giữ làm lịch sử, không còn chờ xác nhận lại. Hai mã SCR là mã quản lý tài liệu đề xuất.

## 2. Độ phủ 13 trang Thiết lập

| Trang | Số câu |
|---|---:|
| Hàng hóa | 105 |
| Mua hàng | 35 |
| Đơn hàng | 85 |
| Khách hàng | 66 |
| Sổ quỹ | 68 |
| Giao hàng | 52 |
| Thông tin cửa hàng | 64 |
| Quản lý tiền tệ | 60 |
| Quản lý người dùng | 90 |
| Bảo mật | 70 |
| Khóa sổ | 70 |
| Lịch sử thao tác | 105 |
| Mẫu in | 85 |
| **Tổng** | **955** |

955 mã chỉ mục duy nhất được kiểm đếm; đủ 765 câu của 11 trang phục hồi, 190 câu Hàng hóa và Mẫu in. 150 câu mới đã kiểm tra khớp trực tiếp dòng TXT; 805 câu cũ kế thừa từ v1.7, không tuyên bố đã so nguyên văn độc lập với toàn bộ lịch sử chat.

## 3. Đồng bộ và giới hạn

[Decision Trace](../../07-management/traceability/settings-decision-trace-v1.8.md) · [Pending Register](../../07-management/pending-settings-register-v1.8.md) · [Danh mục truy vết](../System_Traceability_Catalog_v1.8.md). 44 Screen Spec Markdown; giữ RET-002 Draft. Không đóng các Pending nghiệp vụ; G01–G10 giữ nguyên. Chưa ánh xạ AC/TC từng câu hoặc ma trận API, chưa chạy ứng dụng. Không sửa code, dữ liệu shop, ổ D.

- Tiền tệ: VND duy nhất, 0–4 chữ số hiển thị, mặc định 0; giá bán và thu/chi/công nợ/thanh toán VND nguyên, giá vốn nội bộ tối thiểu 6 chữ số, Decimal/Numeric và HALF_UP. Precision/Scale chi tiết và tồn âm lịch sử giữ Pending.
- Người dùng: một hồ sơ nhân viên, Admin/Staff cố định, Staff mới không quyền nghiệp vụ, quyền riêng từng tài khoản, backend kiểm tra, không vượt khóa sổ; cơ chế thêm Admin và mapping API Pending.

## 4. Kiểm tra gói

- 374 file nguồn; 385 file đầu ra; thêm 11, cập nhật 14, xóa 0.
- 4571 lượt liên kết Markdown tương đối, 0 đích thiếu; không kiểm anchor/URL ngoài.
- 109 khóa Pending/phụ thuộc có mã ở register Thiết lập (gồm 7 SGO-DEP), ngoài 10 gate hệ thống; không phải tổng Pending toàn hệ thống.
- ZIP kiểm CRC, 2 TXT mới giữ nguyên byte.

### File cập nhật

- `00-overview/feature-inventory.md`
- `00-overview/module-inventory.md`
- `00-overview/screen-inventory.md`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung-numbered-summary-v1.3.html`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung-numbered-summary-v1.3.md`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung.html`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-nguoi-dung.md`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-tien-te.html`
- `01-reference-analysis/thiet-lap/recovered-v1.2/quan-ly-tien-te.md`
- `04-business-rules/settings-cross-cutting-rules-v1.5.md`
- `07-management/changelog.md`
- `07-management/decision-log.md`
- `07-management/dependency-register.md`
- `README.md`
