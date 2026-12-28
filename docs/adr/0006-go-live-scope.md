# ADR 0006 · Phạm vi go-live của Store

**Trạng thái** · Đã chốt ngày 11/12/2026 (việc PM-05 trong lịch dự án), người quyết định: chủ dự án.

**Hiệu lực** · Áp dụng cho bản go-live, cũng là ngày cutover với Origin, dự kiến 17/01/2027 ([ADR 0002](0002-store-source-of-truth.md)).

## Bối cảnh

- docs-spec có 44 Screen Spec ở mức Functional Baseline giới hạn. Riêng RET-002 vẫn là Draft.
- Còn 10 cổng hệ thống G01–G10 đang Pending ([pending-settings-review-v1.9](../../docs-spec/07-management/pending-settings-review-v1.9.md)).
- Lịch 5 tuần có 179 việc, có ngày tới 23 việc chạy song song.
- Từ ngày cutover, tồn kho chỉ còn ở Store, nên mọi giao dịch bán (web và tại quầy) đều phải ghi trong Store.

## Quyết định

### 1. Phạm vi theo màn

| Nhóm | Màn |
|---|---|
| **A — Ghi thật (32)** | PRODUCT-001, PRICE-001, IC-001, IC-002, PUR-SUP-001/002, PUR-IMP-001/002, PUR-RET-001/002, ORD-BOOK-001/002/003, ORD-INV-001/002, ORD-SHIP-001, ORD-DEL-001/002, ORD-RET-001, CUS-001, EMP-001, CASH-001, DASHBOARD-001; Thiết lập: GOODS, USER, STORE, CURRENCY, ORDER (SET-ORDER-001), DELIVERY, CUSTOMER, PURCHASE, CASH |
| **B — Bản tối thiểu (5)** | REPORT-001 Cuối ngày, REPORT-002 Bán hàng, REPORT-004 Hàng hóa (chỉ mối quan tâm Bán hàng). Mối quan tâm của từng báo cáo chốt ở PM-22. SETTINGS-AUDIT: xem, lọc, xem chi tiết; chưa có xuất file. SETTINGS-PRINT: dùng mẫu mặc định cho các loại chứng từ, xem trước và in; chưa có trình sửa mẫu |
| **C — Hoãn sau go-live (7)** | ORD-RET-002 (Draft), REPORT-003 Đặt hàng, REPORT-005 Khách hàng, REPORT-006 Nhà cung cấp, REPORT-007 Nhân viên, SETTINGS-SECURITY (chính sách phiên và mật khẩu dùng mặc định của Keycloak), SETTINGS-LOCK |

Màn nhóm C không xuất hiện trên menu và trong danh mục quyền (câu 88 của SCR-SETTINGS-USER-001). Không bật thao tác nào đang Pending.

### 2. Bán tại quầy

Shop bán tại quầy bằng Store. POS (INV-002) bật đủ ba chế độ Bán thường, Bán nhanh và Bán giao hàng. Từ ngày cutover, shop ngừng bán trên KiotViet.

### 3. Cổng hệ thống

| Cổng | Yêu cầu trước go-live |
|---|---|
| G01 Tồn kho, G06 Phân quyền, G08 Làm tròn/công nợ, G09 Bỏ Kênh bán | Đóng hoàn toàn |
| G02 Trả hàng, G03 Thanh toán, G04 COD, G05 Hủy/đảo, G07 Báo cáo | Đóng đủ cho các màn nhóm A/B. Phần vượt ngoài phạm vi thì để ẩn |
| G10 Ảnh tham chiếu còn thiếu | Không chặn go-live |

Lịch hiện chưa có việc chốt ma trận Hủy/đảo chứng từ (G05), nên thêm việc PM-23.

### 4. Khi trễ

Nếu đến ngày 28 vẫn còn màn nhóm A/B chưa xong, giữ đủ phạm vi và **lùi ngày go-live/cutover** cho tới khi xong. Origin chạy như hiện tại cho tới ngày cutover mới.

## Hệ quả

- Lịch: 12 việc của nhóm C chuyển trạng thái "Hoãn". Các việc này không tính vào Tổng việc và không bị báo trễ.
- RET-002 hoãn, nên PM-13 được chốt qua quyết định này.
- Chủ shop cần dự trù thời gian vận hành song song với KiotViet cho tới ngày cutover, kể cả khi ngày này bị lùi.

## Bổ sung chặng 173 — 28/12/2026

DEC-173-001 thay phạm vi nhóm C đối với REPORT-003/005/006/007: mở bốn báo cáo cho Admin ở bản thử; các màn nhóm C khác không đổi. Chưa deploy, không tự nghiệm thu.
