# Chặng 179 – Bàn giao kiểm chứng nghiệm thu

Nền main `f9d401a` (PR #118, Store và Origin two-system CI xanh trước khi bắt đầu). Nhánh `feature/stage-179-report-security-acceptance`. Chỉ dữ liệu mẫu, không merge/deploy, không sửa bản dùng thử của chủ dự án.

## Quyết định và thay đổi

- Commit đầu tiên `b5102bd`: ADR 0017 DEC-179-001 (Tuần này thứ Hai–Chủ nhật giờ VN, giữ 7 ngày qua), DEC-179-002 (hoãn hai kiểu gộp Đặt hàng); ADR 0027 DEC-179-003 (hai giới hạn native của bảo mật, xem lại trước dùng thật).
- 179.1–5: chỉ thêm lọc/tìm khách và NCC theo mã, tên có/không dấu, SĐT; tìm trên lựa chọn có quyền, ID không đổi, metadata không mở cho Staff/ba báo cáo đã nghiệm thu. Tất cả ca tiền bắt buộc dùng nguồn thật; không sửa công thức tiền/nợ/tồn/giá vốn/report cũ.
- 179.6: xác thực, mã khôi phục và xuất bằng nút web trên Keycloak native 26.8.2, realm/DB riêng; không bật chính sách mặc định, không sửa nguồn nghiệp vụ.
- 179.7: sửa lỗi nhập ngày khóa trong tương lai vẫn bật nút Lưu; thực tế kiểm khóa/hủy/lưu form cũ, stock/debt/cash giữ nguyên, PDF và reauth native.
- 179.8: phiếu chính đứng trước, các phiếu khác theo ngày đặt rồi mã phiếu, giữ nguyên thứ tự dòng trong từng phiếu. Migration 138 chỉ chỉnh thứ tự capture bản in mới và đọc chi tiết hóa đơn/vận đơn liên quan phiếu gộp; không sửa snapshot cũ, giá trị tài chính hoặc lịch sử. Test POS/giao hàng có 3 phiếu × 2 dòng, tổng 209.997đ, cọc 3.000đ, replay đảo thứ tự nguồn, chứng từ/bản in cùng thứ tự.

## 143 tiêu chí có kết quả rõ ràng

| Nhóm | Mã Schedule | Đạt | Hoãn | Không áp dụng | Chưa đạt | Ma trận |
|---|---|---:|---:|---:|---:|---|
| Đặt hàng | BE-25 / FE-22 | 32 | 9 | 1 | 0 | [42 dòng](stage-179-booking-report-matrix.md) |
| Khách hàng | BE-27 / FE-24 | 30 | 0 | 0 | 0 | [30 dòng](stage-179-customer-report-matrix.md) |
| Nhà cung cấp | BE-28 / FE-25 | 29 | 0 | 1 | 0 | [30 dòng](stage-179-supplier-report-matrix.md) |
| Nhân viên | BE-29 / FE-26 | 25 | 1 | 0 | 0 | [26 dòng](stage-179-employee-report-matrix.md) |
| Bảo mật | BE-38 / FE-35 | 6 | 1 | 0 | 0 | [7 dòng](stage-179-security-matrix.md) |
| Khóa sổ | BE-41 / FE-38 | 8 | 0 | 0 | 0 | [8 dòng](stage-179-lock-matrix.md) |
| **Tổng** | **12 mã** | **130** | **11** | **2** | **0** | **143** |

**Đủ căn cứ để chủ dự án xem xét nghiệm thu: cả 12 mã.** Không tự chuyển mã nào sang Đã nghiệm thu.

- Hoãn: AC-RBOOK-02, 17, 20–23, 28 (DEC-179-002); AC-RBOOK-11, 30 (DEC-179-004); một phần AC/TC-REMP-24 (DEC-179-006); một phần AC-SET-SEC-06 (DEC-179-003).
- Không áp dụng: AC-RBOOK-18, AC-RSUP-010 (DEC-179-005).

## Sửa sau review 29/12/2026

- Ô "Tìm khách hàng": gõ chữ mà chưa chọn khách thì có dòng nhắc báo cáo vẫn tính tất cả khách.
- Gộp phiếu đặt: phiếu chính đứng đầu, các phiếu còn lại theo ngày đặt rồi mã phiếu, thay cho thứ tự UUID.
- CI: `tests/fixtures/run-required-test.mjs` báo đỏ nếu test khóa sổ hoặc bảo mật không thật sự chạy.
- Thêm test cho 13 tiêu chí còn thiếu, ghi DEC-179-004, 005, 006.

## Kiểm thử thực tế (29/12/2026)

| Lệnh/fixture | Kết quả |
|---|---|
| pnpm api:generate + git diff generated | exit 0, không drift |
| pnpm lint | exit 0 |
| pnpm typecheck | exit 0 (3 workspace) |
| pnpm test:unit | 184/184, 42 file |
| pnpm build | exit 0; cảnh báo chunk Vite >500 kB đã biết |
| stage-173-reports + stage-179-booking-report PG | 15/15, 34,86s |
| stage-179-party-reports PG | 7/7, 17,45s |
| stage-179-employee-report PG | 5/5, 9,43s |
| stage-179-merge-order PG | 2/2, 8,61s |
| Lock PG/PDF/registry + thật Chromium | 14/14 + 1/1, native grant bổ sung trong export |
| Native Store export button (Keycloak thật) | 1/1, 35,62s |
| Native Store login/recovery (Keycloak thật) | 1/1, 140,38s |
| UI stage-179-report-filters/employee/parties | 5/5, 12,9s |
| run-sales-return-e2e.mjs (thật PG/API/Chromium) | 14/14, 42,2s; ca booking hover tăng assertion chạy riêng 1/1, 4,8s |
| Sau review: lint, typecheck, build; unit; PG gộp phiếu, khách, NCC, đặt hàng; UI báo cáo và khóa sổ; E2E báo cáo thật; khóa sổ thật | exit 0; 185/185; 2 + 9 + 3; 35/35; 15/15; 1/1 |
| Toàn bộ CI | Chờ exact PR head Store + Origin two-system; full integration/UI ở CI, không tuyên bố full local |

Mẫu bắt buộc: X200k + Y300k có cọc 100k → lọc X 200k; khách kỳ trước 500k, kỳ này trả 200k → -200k, tỷ suất N/A; NCC nhập 100k trả ngay 20k → nợ 80k; hàng trả 100k nhận 40k/cấn 60k; A bán 300k thu ba lần, B nhận trả 100k → A 200k, B 0.

Các ca native, khóa sổ thật và browser fixture chạy cô lập, không dùng bản thử của chủ dự án; CI chạy riêng 2 test native bằng realm mới, lock real browser và booking E2E thuộc fixture hiện có. Các container test do chặng này sử dụng đã dừng sau kiểm. Không thử máy in thật, không deploy, không UAT bằng dữ liệu thật.

## Điều kiện đóng chặng

Chưa đóng chặng: chủ dự án review, sửa/merge PR và main exact CI xanh. Sau khi chủ dự án xác nhận không còn lỗi review mới cập nhật bản dùng thử (giữ dữ liệu mẫu), cập nhật Schedule theo mã được chủ dự án duyệt và xử lý file kế hoạch. Không xóa plan, không thay Schedule và không tự merge trong PR này.
