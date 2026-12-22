# Backend và vận hành

[Tiến độ Store](README.md) · [Hợp đồng API](../openapi.yaml) · [Hướng dẫn Swagger](../swagger.md)

## Mốc đã nghiệm thu

- [x] [Chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md) · TEST-01, BE-04 và FE-27.
- [x] [Chặng 142](../archive/stages-123-143/stage-142-review.md) · OPS-02 và REV-01. CI của mốc trước khi tách controller đã đạt.
- [x] [Chặng 143](../archive/stages-123-143/stage-143-backend.md) · ARC-04, BE-01 và API-01. Đã kiểm 18 module, 20 controller và 211 route cục bộ.
- [x] [Chặng 144](stage-144-api-navigation.md) · **API-02, FE-01**. Đã đối chiếu hợp đồng API và kiểm điều hướng 8 phân hệ theo quyền, đăng xuất, bàn phím, màn hình 390 và 1440 px.
- [x] [Chặng 145](stage-145-security-remediation.md) · **SEC-01**. Đã [rà soát bảo mật](stage-145-security-review.md) và xử lý 4 phát hiện. Còn kiểm chính sách Keycloak và giới hạn đăng nhập trên staging trước triển khai.
- [x] [Chặng 146](stage-146-catalog-search-performance.md) · **DB-06**. Đã kiểm EXPLAIN và chỉ mục pg_trgm. Cả 16 ca tìm kiếm trên 10.000 SKU thử đạt ngưỡng 200 ms.
- [x] Chặng 147 · Đã nghiệm thu diễn tập cục bộ và công cụ đối soát trên dữ liệu mẫu. Cả 6 ca kiểm thử đối soát đạt, gồm kiểm đơn vị, tham chiếu SKU riêng từng nguồn và số lô hết hạn.

Chủ shop nghiệm thu chặng 144–147 ngày 22/12/2026. [PR #42](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/42) gồm cả chặng 143. CI đạt trên `944d358`, đã merge vào main tại `56afa6a`.

## Hai việc còn mở theo hạn gốc

- [ ] [OPS-03](stage-147-staging-recovery.md) · Khôi phục PostgreSQL và bucket trên staging trong tối đa 30 phút, đối chiếu SKU, tồn và chứng từ.
- [ ] [DATA-01](stage-147-data-audit.md) · Kiểm kê bản xuất được phép từ Origin và KiotViet, lập báo cáo ngoại lệ cho PM-19.

## Đang chờ nghiệm thu riêng

- [ ] BE-05 · Gắn AC-04 và AC-41 với ca lọc OR trong cùng nhóm và AND giữa các nhóm trên cùng SKU. Xem [đối chiếu chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md) và [Danh sách hàng hóa](product-list-checklist.md).
