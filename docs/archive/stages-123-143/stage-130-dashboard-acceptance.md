# Tổng quan · Chặng 123–130 · Nghiệm thu

Áp dụng [hợp đồng nguồn chặng 125](stage-125-dashboard-revenue-sources.md), [58 tiêu chí Dashboard](../../../docs-spec/06-testing/dashboard-acceptance-criteria.md) và [ca nghiệp vụ](../../../docs-spec/06-testing/dashboard-test-cases.md). Chủ shop đã nghiệm thu phạm vi thử cô lập ngày 21/12/2026. Chưa bật production.

- [x] [PR #33](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/33) · [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50823919399), merge 0dd6e50.
- [x] [PR #34](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/34) · Sau #33, đổi đích sang main. [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50832312015) trên 31aa633, merge 9073e77.
- [x] Đã cập nhật Schedule các dòng 105, 125, 126 và 133. Giữ mở phần chưa phủ nguồn và phân quyền.

| Chặng | Đã triển khai và kiểm | Giữ mở |
| --- | --- | --- |
| 126 | Bốn thẻ: doanh thu và số hóa đơn, tiền hàng đã hoàn, so hôm qua, so cùng kỳ. Một hóa đơn thu nhiều phương thức chỉ tính một lần/ngày. Dùng dữ liệu theo VN và chuỗi số nguyên VND, thực hoàn có thể tạo doanh thu thuần âm. | Thu nợ sau chưa có nguồn phân bổ, COD có phí chưa phân được phần hàng/phí theo lần thu; không bao gồm dữ liệu legacy thiếu liên kết. Tháng khác độ dài, mẫu số âm hoặc 0 không hiện tỷ lệ. |
| 127 | 5 kỳ độc lập và 3 nhóm biểu đồ ngày/giờ/thứ, cùng một phép tổng hợp; cột âm/dương, số tiền khi chọn bằng bàn phím/chạm và bảng dữ liệu. | Chưa cho biết hiệu năng trên dữ liệu production; không cộng số ngoài phạm vi nguồn đối soát. |
| 128 | Top tối đa 10 SKU theo lượng bán thuần POS tại quầy; theo tiền hàng thuần khi mỗi hóa đơn nguồn xác định đúng một dòng. Kỳ có phân bổ nhiều dòng chưa chốt thì không xếp theo tiền. Top khách theo giá trị mua sau trả, UUID ổn định và nhóm Khách lẻ ở nguồn POS trực tiếp. | Phân bổ SKU nhiều dòng, hỗ trợ toàn bộ giao hàng/cọc trong xếp hạng, trị số âm/0 và quy tắc gom khách lịch sử chưa chốt. |
| 129 | Tối đa 18 hoạt động POS thử đã ghi, đọc chứng từ nguồn, cập nhật 60 giây; tên người thao tác từ tài khoản tạo chứng từ, không suy ra nhân viên thực hiện. Tồn kho: đếm SKU đang kinh doanh có tồn dương và tồn bằng 0, giữ cảnh báo sắp hết/tồn âm và kiểm kho có kiểm quyền riêng. | Chưa gộp đầy đủ hoạt động mua hàng, giao hàng, các thay đổi danh mục và các giao dịch khác; không suy ra tổng lượng/tổng giá trị tồn chưa có hợp đồng, không mở liên kết nhân viên khi chưa có định danh nghiệp vụ. |
| 130 | Đối soát PostgreSQL, ACL, kiểm thử giao diện và Chromium với API/DB thật trong fixture. Không thay migration, chứng từ hay dữ liệu production. | Chưa đóng toàn bộ BE-20/BE-21/FE-18, DEP-DASH hoặc nghiệm thu 58/58. |

## Phạm vi API

- `GET /api/v1/dashboard/sales`, `/revenue`, `/ranking`, `/activity`: đọc riêng cho Admin, không cache; 404 khi cổng `LOCAL_POS_FIXTURE` không bật trên DB loopback hậu tố `_test`. Không mở Staff tài chính, không dùng dữ liệu mẫu trong phiên thật. Giao diện chỉ hiện các phần thử khi đọc được nguồn này; các thẻ kho vẫn theo quyền hàng hóa và kiểm kho hiện hành.
- Báo cáo Bán hàng vẫn theo ADR 0017 (ngày bán/ngày phiếu trả); Dashboard tính theo tiền hàng đủ điều kiện. Đã thu, hoàn thực chi và thay đổi nợ là các sự kiện khác nhau. Không gộp những chỉ số này thành doanh thu toàn cửa hàng.
- Kho chỉ đếm SKU đang kinh doanh: hết hàng là đúng 0, không gộp SKU tồn âm. Không bỏ SKU ngừng khỏi giá trị tồn tương lai; phần đó chưa bật. Không bật chấm công, chi tiết hiệu suất nhân viên, nguồn Origin, thu nợ hoặc phân bổ COD thiếu chứng cứ.

## Bằng chứng chạy

- 40 ca tích hợp POS, trả hàng, cọc, COD trên PostgreSQL 18 + ICU, database loopback riêng; 2 unit thời gian (tổng 42/42). Qua mốc Việt Nam: ngày A 20.000 doanh thu, ngày B nhận hàng trả không giảm tiền, ngày C thực chi 10.000 mới giảm; không đếm lần hai khi gửi lặp. Tổng Theo ngày/Giờ/Thứ cùng 10.000 cho kỳ. Cọc 100.000 trước kỳ cộng 250.000 lúc bán chỉ ghi 350.000 cho Dashboard trên ngày phân bổ. COD có phí thu khách chưa phân bổ không được tính vào tiền hàng; ca không phí đối chiếu PT/PC.
- 10/10 Chromium UI với mock, kiểm chế độ mẫu, điều hướng, quyền, tải lại, rỗng và lỗi. 2/2 Chromium e2e với app + API + PostgreSQL thử: bán 60.000, hoàn 30.000, Dashboard thuần 30.000 và 1 hóa đơn, ba nhóm biểu đồ, Khách lẻ, liên kết chứng từ và 390/768/1440 px; ca thứ hai thử gửi lại khi mất phản hồi.
- Sinh OpenAPI client, typecheck, ESLint phạm vi thay đổi, build, `git diff --check` đạt. Build còn cảnh báo kích thước bundle. Chưa đo hiệu năng production.

## Cách an toàn để tiếp tục

Giữ phạm vi UI tài chính ở fixture cho tới khi có dữ liệu nguồn thật và ca đối soát mở được giải quyết. Không cần rollback DB; hoàn tác phần đọc và giữ nguyên cổng hiện có.

## Hồi quy sau review chặng 130

- [x] M01 · AC-DASH-021 — Khi thẻ hôm nay lỗi 500, biểu đồ, xếp hạng và hoạt động vẫn hiển thị. Thử lại giữ kỳ đã chọn. Lỗi 403 không mở các phần tài chính.
- [x] M02 · AC-DASH-015–016 — Ở 1440 × 900, danh sách 18 hoạt động mẫu hiển thị trọn 14 dòng và cuộn được tới dòng cuối bằng bàn phím.
- [x] M03 · AC-DASH-030, 054 — Sau 125 giây, nhãn đổi từ “Vừa xong” sang “2 phút trước” dù API trả cùng dữ liệu.
- [Playwright](../../../tests/ui/dashboard.spec.ts) và phân quyền đạt 19/19, unit 64/64, tích hợp PostgreSQL 40/40, E2E bán và trả hàng 2/2. ESLint phạm vi sửa và build đạt. Chưa nghiệm thu production.
- [x] Sau lỗi CI tại 768 px, kiểm hai nút thử lại khi API kho lỗi ở 320, 390 và 768 px. Đạt 15/15 ca Dashboard, ESLint và build web. CI toàn PR đạt sau sửa.
