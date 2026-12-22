# Backend và vận hành

[Tiến độ Store](README.md) · [Hợp đồng API](../openapi.yaml) · [Hướng dẫn Swagger](../swagger.md)

## Mốc đã nghiệm thu

- [x] [Chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md) · TEST-01, BE-04 và FE-27.
- [x] [Chặng 142](../archive/stages-123-143/stage-142-review.md) · OPS-02 và REV-01. CI của mốc trước khi tách controller đã đạt.
- [x] [Chặng 143](../archive/stages-123-143/stage-143-backend.md) · ARC-04, BE-01 và API-01. Đã kiểm 18 module, 20 controller và 211 route cục bộ. Chưa có kết quả CI cho commit 71dce49 trong báo cáo này.

## Sáu việc trễ theo hạn gốc

- [ ] **144 · API-02** — Đối chiếu hợp đồng danh mục, nhà cung cấp, thẻ kho và quyền phiên với server, client và nơi gọi ở giao diện.
- [ ] **144 · FE-01** — Kiểm đủ tám phân hệ theo quyền, chức năng chưa bật, đăng xuất, bàn phím và độ rộng 390/1440 px.
- [ ] **145 · SEC-01** — Rà OIDC/PKCE, phiên, Origin, PDF, upload và cấu hình. Kiểm bổ sung 401/403 cho API cần bảo vệ phát sinh sau SEC-02, giữ mốc nghiệm thu cũ.
- [ ] **146 · DB-06** — Kiểm chỉ mục tìm kiếm danh mục bằng EXPLAIN và đo trên 10.000 SKU thử với mục tiêu dưới 200 ms.
- [ ] **147 · OPS-03** — Diễn tập khôi phục PostgreSQL và bucket trên staging trong tối đa 30 phút, đối chiếu SKU, tồn và chứng từ.
- [ ] **147 · DATA-01** — Kiểm kê Origin và KiotViet từ bản xuất được phép, thống kê mã sai, barcode trùng, tồn âm, hạn sử dụng và giá vốn thiếu.

## Đang chờ nghiệm thu riêng

- [ ] BE-05 · Gắn AC-04 và AC-41 với ca lọc OR trong cùng nhóm và AND giữa các nhóm trên cùng SKU. Xem [đối chiếu chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md) và [Danh sách hàng hóa](product-list-checklist.md).
