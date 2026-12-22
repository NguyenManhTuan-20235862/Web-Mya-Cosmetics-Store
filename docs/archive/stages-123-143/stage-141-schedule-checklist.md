# Chặng 141 · Đối chiếu Schedule sau nghiệm thu ngày 22/12/2026

Đối chiếu 170 công việc của chặng 140 với trang Chi tiết. Giữ nguyên hạn và 13 dòng Hoãn ngoài phạm vi tính tiến độ. Ngày 9/35 có 50 việc đã nghiệm thu (29,41%), 1 chờ nghiệm thu, 83 đang làm và 36 chưa bắt đầu.

## Chủ shop đã nghiệm thu

- [x] **TEST-01 · dòng 36** — Sổ kho trên cơ sở dữ liệu thử, gồm lệnh đồng thời, chống ghi trùng, tồn có dấu và giá vốn bình quân. [Ca tích hợp](../../../tests/integration/inventory-post.test.ts#L80) · [CI PR #36](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50876707308).
- [x] **BE-04 · dòng 53** — API danh mục kiểm tên trùng cùng cha, chống vòng, đổi thứ tự và từ chối xóa mục đang dùng. [Kiểm thử danh mục](../../../tests/integration/catalog-master-data.test.ts#L53) · [Kiểm thử HTTP](../../../tests/integration/catalog-settings-http.test.ts#L1006). API-02 và TC-SGO-X10 vẫn mở.
- [x] **FE-27 · dòng 77** — Giao diện quản lý Staff, ma trận quyền, cấp và thu hồi ngay trong phiên đang mở. [Kiểm thử phân quyền](../../../tests/e2e/staff-permissions.spec.ts#L5) · [Kết quả chặng 63](../stages-35-63/stage-63-verification.md).

## 12 việc chuyển từ Chưa bắt đầu sang Đang làm

Các mục dưới đây đã có kết quả một phần. Chỉ đánh dấu khi đủ tiêu chí của cả công việc.

- [x] **OPS-02 · dòng 27** — [Chặng 142](stage-142-review.md) đã xác minh CI trên main tại e388fbe và cập nhật README. Chủ shop đã nghiệm thu ngày 22/12/2026.
- [ ] **OPS-03 · dòng 42** — Đã thử migration 018 và dump/restore PostgreSQL cục bộ ngày 16/12. Còn diễn tập staging, PITR, khôi phục PostgreSQL và S3/PDF trong 30 phút, đối chiếu SKU, tồn và chứng từ.
- [x] **ARC-04 · dòng 45** — Chủ shop đã nghiệm thu [chặng 143](stage-143-backend.md) ngày 22/12/2026. Đã lập sơ đồ 18 module, kiểm tra không còn vòng phụ thuộc và áp dụng vào BE-01.
- [x] **REV-01 · dòng 56** — [Chặng 142](stage-142-review.md) đã tổng hợp review sổ kho, quyền và migration cùng phiên bản với CI. Chủ shop đã nghiệm thu ngày 22/12/2026.
- [ ] **SEC-03 · dòng 89** — Đã kiểm giới hạn ảnh và chống công thức trong tệp xuất. Còn rà quyền bucket, loại MIME sai, tệp quá lớn và ký tự nguy hiểm.
- [ ] **PM-17 · dòng 137** — Đã nghiệm thu từng phần từ Khách hàng đến Tổng quan. Còn đối chiếu công nợ, COD, phân công và dữ liệu lịch sử trước khi đóng cả cụm.
- [ ] **REV-03 · dòng 138** — Đã review Sổ quỹ, POS, giao hàng, trả hàng và nhân viên theo cụm. Còn tổng hợp kết quả và các vướng mắc trên cùng phiên bản.
- [ ] **FE-39 · dòng 170** — Đã kiểm bàn phím, quyền và kích thước theo từng màn. Còn rà focus, tràn, lỗi console và dữ liệu rỗng toàn hệ thống ở 390 và 1440 px.
- [ ] **REV-04 · dòng 176** — Đã review và sửa lỗi Báo cáo cuối ngày. Còn REPORT-002, REPORT-004, thiết lập chưa hoàn thành và API máy với máy.
- [ ] **OPS-05 · dòng 181** — Đã có kiểm tra sẵn sàng và hướng dẫn vận hành. Chưa kiểm chứng TLS, sao lưu, nhật ký, giới hạn truy cập và phương án khôi phục tại môi trường đích.
- [ ] **OPS-06 · dòng 188** — Đã có hướng dẫn cục bộ và khôi phục danh mục. Còn chốt trình tự, người phụ trách, ngưỡng quay lui và diễn tập chuyển đổi trên staging.
- [ ] **DOC-04 · dòng 189** — Đã có tài liệu kỹ thuật và vận hành. Còn hướng dẫn theo vai trò, xử lý lỗi thường gặp và duyệt nội dung với chủ shop.

## 11 việc trễ ở chặng 141 · còn 6 sau nghiệm thu chặng 143

- [x] **OPS-02 và REV-01** — Đã nghiệm thu ở [chặng 142](stage-142-review.md).
- [x] **ARC-04, BE-01 và API-01 · dòng 45, 32, 34** — Đã nghiệm thu ở [chặng 143](stage-143-backend.md).
- [ ] **OPS-03 · dòng 42** — Còn diễn tập khôi phục PostgreSQL và bucket trên staging trong tối đa 30 phút, đối chiếu SKU, tồn và chứng từ.
- [ ] **FE-01 · dòng 33** — Đối chiếu điều hướng, đăng xuất và chức năng chưa bật theo quyền trên tám phân hệ.
- [ ] **DATA-01 · dòng 43** — Kiểm kê Origin và KiotViet từ bản xuất được phép, thống kê trùng SKU và mã vạch.
- [ ] **DB-06 · dòng 48** — Kiểm chỉ mục, lưu EXPLAIN và đo tìm kiếm với 10.000 SKU theo ngưỡng dưới 200 ms.
- [ ] **API-02 · dòng 55** — Đối chiếu OpenAPI, client và hợp đồng danh mục, thẻ kho, quyền.
- [ ] **SEC-01 · dòng 35** — Còn rà OIDC/PKCE, phiên, Origin, PDF, tải tệp và cấu hình. Giữ trạng thái Chưa bắt đầu.

## Phạm vi cần theo dõi riêng

- [ ] **FE-04 · dòng 54** — [TC-SGO-X10](../../progress/goods-settings-checklist.md#L162) còn chờ kiểm quan hệ và thứ tự nhóm trên báo cáo có bộ lọc nhóm.
- [ ] **BE-05 · dòng 61** — Giữ Chờ nghiệm thu. Gắn AC-04/41 với kiểm thử lọc OR trong nhóm và AND giữa nhóm trên cùng SKU.
- [ ] **SEC-02 · dòng 64** — Giữ nghiệm thu 29/29 API ở [chặng 5](../stages-01-34/stage-5-verification.md#L12). Rà bổ sung ca 401/403 cho các API cần bảo vệ phát sinh sau đó.

Chặng 141 chỉ cập nhật hồ sơ theo kết quả đã có. Chưa chạy lại kiểm thử ứng dụng hoặc xác minh điều kiện triển khai.
