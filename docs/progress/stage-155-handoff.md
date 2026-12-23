# Chặng 155 — Bàn giao Thiết lập và rà giao diện

Nhánh 155 kế thừa bản 154 đã push (`6c73bff`), base PR tạm là nhánh 154 vì chủ dự án chưa merge. Chủ dự án tự review/sửa/merge. Chỉ thêm migration 097; không sửa migration cũ; không bật production hoặc dữ liệu thật.

| Việc | Kết quả local | Còn mở |
|---|---|---|
| 155.1 BE-39, FE-36 | Lịch sử thao tác Admin-only, lọc, chi tiết redaction, quyền cột riêng, lưu append-only; audit login/logout và PDF terminal; inventory route ghi dữ liệu. | AC08 IP trusted proxy chờ 160.2, lịch sử thiếu before/after/IdP-only không suy đoán; link nguồn chưa đủ, export hoãn. [Bảng chi tiết](stage-155-1-audit.md). |
| 155.2 FE-37 | 9 nhóm mẫu, A4/K80 theo ADR 0012, bản in thử PDF thực watermark dữ liệu mẫu, không tạo giao dịch, Admin-only. | Không editor, máy in thật chờ UAT; [bằng chứng](stage-155-2-print-templates.md). |
| 155.3 TEST-10 | 13 trang kiểm ma trận: 9 bật, 2 tối thiểu, 2 hoãn; API write-deny Staff/route hoãn/read-only; không thay quyền Quick-add đã chốt. | Smoke và test quyền không thay toàn bộ test chức năng mỗi thiết lập; từng chứng minh prior được chỉ rõ. |
| 155.4 FE-39 | 44 ca Chromium smoke route/live detail 390/1440, keyboard/focus, overflow, console, loading/empty/error đại diện, role denial. | Không khẳng định tất cả trạng thái mọi màn đã mock; không redesign. [Ma trận](stage-155-settings-route-matrix.md). |
| API-05 | OpenAPI/client sau 154, 155.1 và 155.2 sinh đúng; auth/permission API cục bộ kiểm được. | Chờ CI/review/owner acceptance; không sửa trạng thái Schedule. |

## Cổng local hợp nhất

- Codegen khớp, typecheck, lint, build đạt (cảnh báo bundle >500 kB). 103/103 unit (29 file).
- Integration **23/23**, 6 file: `stage-155-settings.test.ts`, `audit-history.test.ts`, `print-snapshots.test.ts`, `report-common.test.ts`, `report-reconciliation154.test.ts`, `stage-145-security.test.ts`. DB mới localhost và dọn đúng tên. Chứng minh PDF thử không thay đổi số print_documents/cash/stock/invoice, 401/403, đúng khổ A4/K80.
- Chromium UI **47/47** (44 route smoke, 2 audit, 1 print), 1 worker, 390/1440. Không skip. API thật kiểm riêng ở integration; UI smoke dùng mock control để kiểm trạng thái.
- CI chung chưa chạy trên PR 155; user review/sửa sau push. Không tự nghiệm thu/deploy.