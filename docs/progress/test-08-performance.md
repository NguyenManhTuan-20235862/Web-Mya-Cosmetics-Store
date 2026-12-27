# TEST-08 — đóng ca hóa đơn bật Còn phải thu

Mốc: p95 danh sách và tìm kiếm dưới 500 ms. Nền đo: `main` db017ed. Đo ngày 27/12/2026 trên PostgreSQL 18 riêng, fixture `tests/performance/stage164.mts` (10.000 SKU, 5.000 khách, 40.000 hóa đơn, 50.101 phiếu quỹ), 30 lượt HTTP mỗi ca. Không dùng dữ liệu thật.

## Nguyên nhân và cách sửa

PostgreSQL chia câu tổng cho ba tiến trình, nhưng mỗi tiến trình tự dựng lại tổng tiền thu và tiền hàng của cả 30.000 hóa đơn POS (`loops=3`, đủ 30.000 dòng mỗi lần). `listInvoices` nay đặt `max_parallel_workers_per_gather=0` trong riêng giao dịch đọc của danh sách. Không đổi API, quyền, công thức tiền hay migration.

## Đo xen kẽ bản cũ và bản mới, ba vòng (p95, ms)

| Ca bật Còn phải thu | Cũ | Mới |
|---|---|---|
| Không lọc, 40.000 hóa đơn | 605 / 578 / 573 | 424 / 436 / 408 |
| Lọc tên hàng phổ biến, 20.000 | 372 / 309 / 466 | 276 / 402 / 284 |
| Lọc tiền mặt, 28.000 | 435 / 417 / 318 | 330 / 252 / 374 |

SHA-256 toàn payload của bản cũ và mới giống nhau. Hai ca có bộ lọc là ca mới thêm vào kịch bản đo.

Một lượt đo trước đó của bản mới vượt mốc: 697 ms (không lọc, p50 304) và 615 ms (lọc tên hàng, p50 464). Ba vòng sau không lặp lại. Máy đo là máy làm việc đang chạy nhiều chương trình nên số liệu dao động; chưa đo trên máy chủ thật.

## Các danh sách khác trên cùng bản

- 15 ca hóa đơn: 15/15 cùng SHA trước và sau, p95 cao nhất 341 ms.
- 27 ca phiếu đặt, vận đơn, quỹ, khách, nhập hàng, hàng hóa, POS: 27/27 dưới 500 ms. Cao nhất là lọc khách theo khoảng nợ, p95 433 ms (max 592).
- 5 ca trả hàng: 5/5 dưới 500 ms, cao nhất 327 ms.
- Báo cáo không thuộc mốc này: cao nhất là lợi nhuận gộp 31 ngày, p95 504 ms.

## Kiểm chứng chức năng

Bốn bộ test PostgreSQL của hóa đơn, POS, giao hàng và công nợ khách đạt 59/59; unit 175/175; lint và kiểm tra kiểu server đạt.
