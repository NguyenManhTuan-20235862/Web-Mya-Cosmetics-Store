# Tổng quan · Chặng 123–124

Mốc đối chiếu 8b5cc85 sau Nhân viên, 21/12/2026. Schedule Chi tiết dòng 126 BE-20 và 133 FE-18. Chủ shop đã nghiệm thu phạm vi thử chặng 123–130 ngày 21/12/2026. Xem [kết quả và các phần còn mở](stage-130-dashboard-acceptance.md).

- [x] 123 · Đối chiếu [58 tiêu chí](../../../docs-spec/06-testing/dashboard-acceptance-criteria.md), [ca nghiệp vụ](../../../docs-spec/06-testing/dashboard-test-cases.md) và [phụ thuộc](../../../docs-spec/07-management/dependency-register.md). Tại mốc gốc, hai nguồn thật là product-catalog và stocktakes. Các nhóm bán hàng, xếp hạng, hoạt động và chấm công dùng dashboard-data.ts.
- [x] 124 · Tách dữ liệu mẫu khỏi phiên thật. Chỉ xem mẫu qua Vite DEV dashboard-preview hoặc products-preview. Không thay số liệu chưa có bằng 0.
- [x] 124 · Kiểm hai cảnh báo hàng đang kinh doanh và quyền. Chưa mở tổng giá trị tồn hay số liệu tài chính.

## Hợp đồng và kiểm thử từng nhóm tại chặng 124

| AC-DASH | Hạng mục | Nguồn, cách kiểm và phần mở |
| --- | --- | --- |
| 001–002, 028–029, 036–042 | Kết quả bán hàng | Chờ đối soát khoản thu đủ điều kiện theo giờ Việt Nam. Đếm hóa đơn duy nhất dù thu nhiều lần, so với cả hôm qua và cùng kỳ tháng trước. Loại cọc chưa phân bổ, COD chưa thu và phí vận chuyển thu hộ. Thu nợ chỉ tính một lần. Hóa đơn thu 700 nghìn, trả 400 nghìn cấn 300 nghìn thì chỉ giảm 100 nghìn thực hoàn. |
| 003–007, 027, 034, 057 | Biểu đồ | Đã có bản thử chặng 127, tiếp tục đối soát theo ngày, giờ, thứ, 5 kỳ độc lập. Mặc định ngày trong tháng này. Kiểm tổng bằng nhau, tooltip đủ tiền trên cảm ứng và bàn phím. |
| 008–013, 025–026, 043–044 | Top SKU và khách | Chờ đối soát phân bổ trên từng SKU và lượng thuần sau trả, khách lẻ, đồng hạng, giá trị âm hoặc 0. Kiểm tối đa 10, nhãn đủ tên, giá trị và trạng thái rỗng. |
| 014–017, 030–031, 053–054 | Hoạt động | Phiếu đã cân bằng chỉ là một nguồn. Chờ quyền từng sự kiện và liên kết nhân viên. Kiểm tối đa 18, thấy 14 trên desktop, cuộn, thời gian tương đối và tự cập nhật. |
| 018–019, 022–024, 035, 045–052 | Kho | GET /api/v1/product-catalog, businessStatus=active. Sắp hết dùng low-stock (0 < tồn ≤ ngưỡng riêng, mặc định 5). Tồn âm dùng range và stockTo=-1. Đếm totalSkus, hiện tối đa 5 SKU theo thứ tự danh mục, mở danh sách cùng bộ lọc. Chưa thay thế 5 chỉ số kho. DEP-DASH-015 còn mở về SKU ngừng, tổng có dấu và thiếu giá vốn. Không loại tồn vật lý ngừng bán khỏi tổng sau này. |
| 020–021, 032–033, 055–056, 058 | Quyền và giao diện | Phiên thật kiểm quyền hàng hóa và kiểm kho riêng. Query tách theo tài khoản và thẻ, làm mới cảnh báo mỗi 60 giây khi tab hoạt động. Kiểm 390/768/1440 px, rỗng, mất quyền, lỗi cục bộ, thử lại. QR ting ting ngoài phạm vi. |

## Bằng chứng

[Playwright](../../../tests/ui/dashboard.spec.ts) dùng API giả lập. Build web đạt, có cảnh báo kích thước bundle. Lượt đầu 13/14 đạt gồm nhóm phân quyền. Sau khi giữ lỗi giả lập đến thao tác thử lại và thêm ca tự làm mới từ 0, chạy lại đạt 15/15. ESLint và git diff --check đạt. Kiểm trên Chromium với quyền Admin, Staff xem hàng và Staff không có quyền. Hai thẻ cảnh báo chỉ bao gồm SKU đang kinh doanh. Chặng 130 đã kiểm thêm với PostgreSQL và phiên thử cô lập.

Không đổi OpenAPI, migration hoặc cấu hình triển khai. Khôi phục bản web cũ nếu cần hoàn tác. Các API tổng hợp mới cần chốt nguồn, phân quyền và đối soát trước khi bật.
