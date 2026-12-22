# Chặng 139 · Đối soát Báo cáo cuối ngày

## Nghiệm thu ngày 22/12/2026

- [x] Chủ shop nghiệm thu chặng 131–139 trên môi trường thử. [PR #36](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/36) đạt [CI](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50876707308) tại 8ffafcd, merge e388fbe sau [PR #35](stage-135-report-foundation-acceptance.md).
- [x] Đã đối soát Bán hàng, Hàng hóa và Thu chi của REPORT-001. Bằng chứng sau sửa ở cuối trang.
- [x] Schedule đã cập nhật các dòng 99, 125, 128, 131, 134, 136, 141, 147 và 155. BE-22 đạt nghiệm thu bản thử. Các mục còn lại tiếp tục theo dõi phạm vi chưa kiểm.

## Phạm vi thử
- Chặng 136–138 nối ba chế độ tại `/reports`: Bán hàng, Hàng hóa, Thu chi. Report Viewer giữ cùng bộ dòng, tổng và kỳ giữa bảng, biểu đồ, Excel/CSV, PDF và bản in. Tìm trong kết quả không sửa tổng cả kỳ.
- API chỉ bật khi fixture POS chạy trên PostgreSQL loopback với cơ sở dữ liệu thử. Không dùng dữ liệu vận hành; không ghi kho, Sổ quỹ, công nợ hoặc hóa đơn. Xuất/in ghi nhật ký thao tác trong môi trường thử.
- Migration 064 chỉ thêm danh mục quyền và chỉ mục phục vụ kỳ báo cáo. Không cấp quyền tự động. Rollback từ chối xóa khi còn quyền đã cấp cho Staff.

## Các điểm đối soát
| Ca thử | Kết quả mong đợi |
|---|---|
| Bán 20.000₫ ngày A, ghi trả 10.000₫ ngày B, thực chi ngày C | Doanh thu A +20.000₫, B −10.000₫, C 0; Thu chi ngày B không ghi khoản hoàn, ngày C −10.000₫. |
| Hai đơn vị bán, một trả | Còn một đơn vị; giữ giá vốn xuất lịch sử 2.000₫, lợi nhuận gộp 8.000₫. |
| Giao hàng 300.000₫ tiền hàng + 30.000₫ phí, thu COD 300.000₫ và chi phí hãng 30.000₫ | Bán hàng chỉ ghi 300.000₫; cột phân bổ tiền hàng N/A khi chưa tách phí; Sổ quỹ giữ PT/PC riêng. |
| Chuyển quỹ 700₫ và đảo | Hai chân không vào tổng thu chi ngoài quỹ; giữ biến động trên từng quỹ, theo ngày ghi sổ. |
| Staff chưa được cấp quyền, được cấp xem của mình, xem tất cả, xem tiền, xuất, hoặc bị thu hồi | Kiểm tra trực tiếp API, tổng, dữ liệu nhạy cảm, xuất và nhật ký; giá vốn luôn chỉ Admin. |

## Kết quả chạy
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:unit` và `git diff --check` đạt; 70 unit. Cảnh báo kích thước bundle đã có từ trước.
- `pnpm test:integration --no-file-parallelism` trên PostgreSQL 18/ICU cô lập: 288 đạt, 1 skip. Lượt chạy song song ban đầu gặp lỗi nội quan schema trong lúc các suite tạo/xóa schema; chạy tuần tự không còn lỗi.
- `node tests/fixtures/run-sales-return-e2e.mjs`: 4/4 Chromium, có cả giao dịch POS thực trên dữ liệu thử, ba chế độ báo cáo, XLSX và PDF/in của Report Viewer.

## Phần giữ mở
- Bộ lọc nghiệp vụ theo khách, nhân viên và phương thức bán/thanh toán, danh sách chứng từ liên kết sâu, và các cột không có nguồn đã chốt chưa nằm trong lượt nghiệm thu này. Không suy luận phân bổ COD từng phần khi có phí, công nợ lịch sử hoặc số dư đầu/cuối quỹ.
- [ ] Còn kiểm dữ liệu lịch sử, tải ở quy mô vận hành và máy in vật lý. BE-23, FE-20 và SEC-04 còn mở. Chưa triển khai production.
- Hai báo cáo riêng Bán hàng (REPORT-002) và Hàng hóa (REPORT-004) ngoài phạm vi; không nhầm với hai chế độ của REPORT-001.

## Hồi quy sau đồng bộ nhánh nền 74d6d0f
- [x] M01 — Xuất CSV giá vốn trả hàng −100.000.000 dạng số, giữ nguyên mã SKU dạng văn bản và kiểm giá trị thập phân lớn.
- [x] M02 — Tìm được giờ Việt Nam, tiền có dấu phân nhóm và cột Đã thu. Staff không có quyền xem tiền không tìm được theo số tiền ẩn.
- [x] M03 — Chromium kiểm mã SKU 100 ký tự không tràn ở 320, 390 và 768 px.
- Kết quả cục bộ đạt 74 unit, 288 tích hợp chạy tuần tự và 5 E2E. Một ca logo lịch sử qua S3/PDF bỏ qua theo cấu hình. ESLint, typecheck, build và git diff --check đạt.
