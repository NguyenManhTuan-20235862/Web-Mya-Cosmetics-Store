# Báo cáo đồng bộ danh mục và Pending — Mya Cosmetics v1.5

**CONSOLIDATION CANDIDATE — không phải Final Functional Baseline.** 05/12/2026. Bước 5–6 trên gói v1.4 thực tế. Không thay đổi mã nguồn, dữ liệu cửa hàng hoặc ổ D.

## 1. Bước 5 — Đồng bộ danh mục

- Screen Inventory: 36 file Screen Spec Markdown (35 baseline giới hạn, 1 Draft RET-002); 13 trang Thiết lập đã duyệt, 5 có đặc tả, 8 chưa đủ nguyên văn. [Danh mục](../../00-overview/screen-inventory.md).
- Module/Feature Inventory: bổ sung 19 nhóm chỉ mục SEC/LOCK/AUDIT; không tự cấp FT mới. [Module](../../00-overview/module-inventory.md) · [Feature](../../00-overview/feature-inventory.md).
- Decision Log: 525 câu có văn bản theo từng số trong chỉ mục (435 chi tiết + 90 tóm lược), 430 câu thiếu văn bản từng câu; 520 thiếu nguyên văn. [Truy vết](../../09-archive/previous-versions/settings-decision-trace-v1.5.md).
- Business Rules: [chỉ mục xuyên module](../../04-business-rules/settings-cross-cutting-rules-v1.5.md), không sửa quyết định nguồn; REC và SFB ưu tiên tại điểm mâu thuẫn đã chốt.
- Acceptance Criteria/Test Case: 24 ca thiết kế bổ sung cho Bảo mật/Khóa sổ/Audit (2 ca BLOCKED trực tiếp); 18 AC mẫu in ánh xạ sang TC chỉ mục. [AC/TC](../../06-testing/settings-security-lock-audit-ac-tc-v1.5.md). Tất cả chưa chạy. Chưa đạt truy vết AC/TC từng quyết định hoặc ma trận endpoint chi tiết.
- [Danh mục liên kết tài liệu](../../09-archive/previous-versions/System_Traceability_Catalog_v1.5.md) liệt kê các file Markdown hiện có ở nhóm screen/feature/BR/test/management.

## 2. Bước 6 — Pending

- 65 mục có mã theo phạm vi nguồn Thiết lập (gồm 7 SGO-DEP); 20 phân loại chặn phần liên quan, 45 không chặn phần đã đủ nguồn. 10 gate hệ thống được liệt kê riêng; không cộng để suy ra số dependency duy nhất toàn hệ thống. [Register](../../09-archive/previous-versions/pending-settings-register-v1.5.md).
- Quét từ khóa Pending/deferred/TBD/blocked/partial, thiếu nguồn, các mã DEP/REM và cụm chưa xác minh trên 269 file Markdown của ZIP v1.4: 3116 lượt dòng khớp trong 235 file. [TSV đối chiếu từng dòng](../../07-management/traceability/pending-source-occurrences-v1.5.tsv). Đây là kiểm kê tự động phục vụ rà soát, **không phải số Pending duy nhất hoặc số chức năng mở**. Có dòng lịch sử, trùng, phủ định, closed, hoặc tham chiếu; không tự phân loại toàn bộ bằng từ khóa. Trạng thái chính thức vẫn theo nguồn. Không đảm bảo thu được mục không có từ khóa, ảnh thiếu không mã, hay nội dung nguồn chưa có. [Triage v1.1](System_Pending_Triage_v1.1.md) giữ nguyên.
- Không đóng Pending; P02 Bảo mật có ảnh KiotViet, UI Mya vẫn cần xác nhận. Khóa sổ phiếu kiểm kho nháp, phân biệt owner/Admin, tiền cọc/COD/return, rounding và mapping audit giữ gate.

## 3. Giới hạn và điều kiện trước triển khai

245/765 nguyên văn ở 11 trang; 90 tóm lược; 430 chưa có văn bản từng câu. 105 Hàng hóa và 85 Mẫu in có nguồn chi tiết. Không yêu cầu duyệt lại. Các bước 1–4 chỉ hoàn thành phần có nguồn. Bước 5–6 đồng bộ danh mục và kiểm kê phạm vi có nguồn; không khẳng định đủ toàn bộ session hoặc đã kiểm thử ứng dụng. Chưa làm technical design, không bật nghiệp vụ Pending.

## 4. Kiểm tra gói

- 338 file đầu vào; 346 file đầu ra; thêm 8, cập nhật 8, xóa 0.
- 2194 lượt liên kết Markdown tương đối; 0 đích thiếu (không kiểm anchor hoặc URL ngoài).
- Các file đặc tả màn hình gốc không sửa; kiểm tra CRC ZIP sau đóng gói.
- Tài liệu cập nhật: `00-overview/feature-inventory.md`, `00-overview/module-inventory.md`, `00-overview/screen-inventory.md`, `06-testing/system-acceptance-v1.0.md`, `07-management/changelog.md`, `07-management/decision-log.md`, `07-management/dependency-register.md`, `README.md`.
