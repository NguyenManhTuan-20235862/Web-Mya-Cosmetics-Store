# 166.1 — TEST-08: lọc khoảng nợ và tổng còn phải thu

Baseline main d82127d (PR 86 + 87). PostgreSQL 18.4 fixture riêng, không dùng dữ liệu thật: 10.000 SKU, 5.000 khách, 30.000 POS + 10.000 giao, 50.101 phiếu quỹ, 52.000 biến động, tồn 162.000 = ledger, quỹ 470 triệu, nợ POS còn 20 triệu, NCC 0. Chứng từ nguồn và chuỗi tồn khớp.

Đo mỗi ca 30 HTTP request thật qua app.inject, sau 1 warm-up; SHA-256 toàn payload, gồm cả trang, tổng, quyền và thứ tự. Không chạy tải test khác cùng lượt đo. Máy Windows có dao động tải nền, không cherrypick p95 đạt.

| Ca | p95 baseline ms | p95 cuối ms | p50 cuối / max | Count | SHA-256 trước/sau |
|---|---:|---:|---|---:|---|
| Lọc nợ khách từ 10.000đ | 664,55 | 456,65 | 377,10 / 496,03 | 250 | 7f7bf32a9d8ec00f17ef2d43021e1603496b6c02bf946507a31625d5d4a08af3 |
| Hóa đơn bật Còn phải thu | 1.421,22 | 664,70 | 465,87 / 726,90 | 40.000 | 5c2bf0b7d795035da0c10f4552d2507c621a0208f7776cbd4dfcebd050b55fd9 |

Kết luận: lọc khoảng nợ đạt lần cuối, hóa đơn còn vượt mốc 500ms. Không nới mốc. Các lần khác: lọc nợ baseline 757,85; sau nhóm POS 414,86 và lần ghép 504,55. Hóa đơn các lần cải tiến 703,74 → 559,77 → 575,03 → 503,74 → 664,70 (cùng SHA). Số liệu dao động nên chưa thể nghiệm thu toàn TEST-08.

## Phân tích

EXPLAIN trước sửa (ms execution, JIT off trong giao dịch đọc): cộng ledger 124,506; sai nguồn POS 270,203 (30.000 vòng aggregate/lateral, đọc phiếu thu); thiếu posting trả POS 0,978; thiếu vận đơn 5,026; sai chứng minh giao 166,872; toàn summary 588,152. Nhóm khoản thu/cọc POS theo invoice_id một lượt, chia sẻ đúng biểu thức balanced với truy vấn scalar; scalar còn dùng cho trang nhỏ. Chỉ kiểm bốn nguồn sai trên ứng viên có số dư trong khoảng, không coi nguồn không khớp là nợ 0. Không tạo bảng/cache nợ. Sau sửa nhóm POS: EXPLAIN scalar 163,051, grouped 145,326, ledger 77,597, trả 0,556, thiếu giao 3,511, chứng minh giao 92,701, full 358,399 ms (lượt đo riêng; chưa bật lọc ứng viên). So toàn bộ 5.000 khách với scalar: 5.000/5.000 khớp, 0 sai, 1.219,78 ms lượt cuối.

Hóa đơn: profile nền truy vấn tổng thông thường 205–284ms, đọc 10.000 hóa đơn giao 167–246ms và 10.000 nguồn thu 106–136ms, cộng POS 23–123ms. Sửa: aggregate chứng minh giao trực tiếp từ cùng view nguồn (số tiền từng loại, nguồn trùng, thiếu/chênh, nợ hãng), không truyền 20.000 dòng về JS; bất kỳ dòng chưa chứng minh thì tổng null. POS cộng ba nhóm nguồn theo cùng quy tắc, loại thu nợ đảo. Tính khóa nợ bằng một join thay vì EXISTS lặp. Profile sau sửa bước đầu vẫn có tổng 188–205ms và chứng minh giao 181–198ms; thêm dùng cột prepaid thật và bỏ join FK trùng. Chi phí đọc/gộp toàn 40.000 hóa đơn và nguồn giao cùng biến động tải khiến p95 còn quá mốc; không bỏ điều kiện chứng minh tiền để đạt tốc độ.

## Kiểm chứng chức năng

- 56/56 ca PostgreSQL thực qua 4 suite: stage-163-cash-customers.test.ts, stage-163-sales-directories.test.ts, delivery-workspace.test.ts, invoice-pos.test.ts. Ca broad grouped kiểm từng nợ scalar, âm/0/dương, nguồn cũ sai, phạm vi Staff, lọc/export; thêm kiểm nguồn sai có số dư thô trong khoảng dương cũng không lọt. Các ca hóa đơn so dòng tổng với tổng các trang, giao/hoàn, phạm vi Staff và nguồn tiền không xác minh.
- Không đổi API, quyền, công thức tiền, migration. Query trước/sau cùng SHA; chưa nghiệm thu khách hoặc deploy.
