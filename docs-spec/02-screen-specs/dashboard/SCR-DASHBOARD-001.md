# SCR-DASHBOARD-001 — Dashboard quản trị v1.0

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Chủ shop và nhân viên có quyền dùng Dashboard để theo dõi bán hàng, tồn kho và hoạt động. Quyền nhân viên xét riêng theo từng khu vực và theo module đích khi mở chi tiết.

| Tính năng | Tài liệu |
|---|---|
| Kết quả bán hàng hôm nay | [FT-DASH-001](../../03-feature-specs/dashboard/FT-DASH-001-sales-summary.md) |
| Doanh thu thuần | [FT-DASH-002](../../03-feature-specs/dashboard/FT-DASH-002-net-revenue.md) |
| Hàng bán chạy | [FT-DASH-003](../../03-feature-specs/dashboard/FT-DASH-003-top-products.md) |
| Khách mua nhiều nhất | [FT-DASH-004](../../03-feature-specs/dashboard/FT-DASH-004-top-customers.md) |
| Hoạt động gần đây | [FT-DASH-005](../../03-feature-specs/dashboard/FT-DASH-005-recent-activities.md) |
| Tổng quan tồn kho | [FT-DASH-006](../../03-feature-specs/dashboard/FT-DASH-006-inventory-summary.md) |
| Bộ lọc thời gian | [FT-COMMON-001](../../03-feature-specs/common/FT-COMMON-001-date-filter.md) |

## Bố cục

Kết quả bán hàng ở đầu vùng nội dung chính, tồn kho nằm ngay dưới. Các biểu đồ thống kê nằm tiếp theo. Activity Feed nằm cạnh vùng chính trên Desktop và chuyển xuống dưới trên màn hình nhỏ. QR ting ting nằm ngoài phạm vi.

| Viewport | Bố cục |
|---|---|
| ≥1440 px | Vùng nội dung chính và Activity Feed |
| 1024–1439 px | Hai vùng thu gọn |
| 768–1023 px | Bố cục dọc hoặc lưới |
| 390 px | Một cột |
| 320 px | Chiều rộng hỗ trợ tối thiểu |

Biểu đồ co theo vùng chứa. Bảng nhiều cột cuộn trong vùng riêng. Hỗ trợ bàn phím, hover và touch. Nội dung dài không phá bố cục, không tràn ngang toàn trang và trạng thái có nhãn ngoài màu sắc.

## Phân quyền

| Quyền | Phạm vi |
|---|---|
| DASHBOARD_VIEW | Truy cập Dashboard |
| DASHBOARD_REVENUE_VIEW | Kết quả bán hàng và doanh thu |
| DASHBOARD_TOP_PRODUCTS_VIEW | Hàng bán chạy |
| DASHBOARD_CUSTOMERS_VIEW | Khách mua nhiều nhất |
| DASHBOARD_INVENTORY_VIEW | Số lượng tồn kho |
| DASHBOARD_INVENTORY_VALUE_VIEW | Giá vốn và giá trị tồn kho |
| DASHBOARD_ACTIVITY_VIEW | Hoạt động gần đây |

Chủ shop có đủ quyền. Backend kiểm tra phiên, quyền trang, quyền khu vực và quyền module đích. Payload loại dữ liệu trái quyền, kể cả giá vốn và giá trị giao dịch trong feed. Chuyển tài khoản phải loại dữ liệu nhạy cảm của tài khoản trước. Cơ chế lọc toàn mục hay riêng số tiền chờ DEP-DASH-009.

## Luồng và trạng thái

Xem [luồng Dashboard](../../05-user-flows/dashboard-user-flow.md).

## Nguồn dữ liệu và cập nhật

Dashboard tổng hợp dữ liệu từ module nguồn. Thanh toán và hoàn tiền cập nhật doanh thu, biểu đồ, xếp hạng liên quan và feed. Hoàn thành bán hàng cập nhật Top SKU theo số lượng và feed. Xuất kho, nhập kho, kiểm kho, đổi ngưỡng, đổi giá vốn và ngừng kinh doanh cập nhật các chỉ số kho tương ứng. Thay đổi quyền cập nhật phạm vi hiển thị.

Tự cập nhật dữ liệu là yêu cầu đã chốt. Mục tiêu phản hồi dưới 2 giây và cập nhật trong 5 giây là đề xuất. Cơ chế truyền dữ liệu chờ Technical Design.

## Phiên bản

| Bản | Nội dung |
|---|---|
| v0.1 | Phân tích ảnh tham chiếu và đề xuất tồn kho |
| v0.2 | Cập nhật 13 quyết định vòng 1 |
| v1.0 | Hợp nhất 24 quyết định vòng 2, baseline chức năng và giao diện |
| v1.1 | Dự kiến cập nhật sau khi hoàn thiện các module nguồn |

## Liên kết Kiểm kho (đồng bộ 01/12/2026)
Tham chiếu [SCR-IC-001](../hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md), [BR-IC](../../04-business-rules/stocktake-rules.md). Cân bằng thành công cập nhật tồn và ACT-009; điều chỉnh tự động chỉ phát ACT-010, không trùng feed. Không ghi doanh thu. Lưu tạm/sửa ghi chú/in/xuất không thay đổi tồn. SCR-IC-002 đã chốt Functional Baseline v1.0 giới hạn; định giá tồn âm và các dependency tích hợp Dashboard vẫn mở.
