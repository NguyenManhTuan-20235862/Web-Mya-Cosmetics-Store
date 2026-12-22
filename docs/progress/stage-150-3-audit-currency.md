# Chặng 150.3 · BE-33 / DB-12 — Tiền tệ và chỉ mục lịch sử thao tác

## Điều đã xác minh

Thiết lập tiền tệ chỉ đọc, VND, theo ADR 0010 (hợp đồng giá vốn). Không tạo bảng thiết lập mới cho chính sách bảo mật hoặc khóa sổ: hai phần này tiếp tục **hoãn** theo DEC-SCOPE-001.

| Dữ liệu | Cột và kiểu PostgreSQL hiện tại |
|---|---|
| Giá bán danh mục, đơn vị và bảng giá phụ | `products.sale_price_vnd`, `product_units.sale_price_vnd`, `sale_price_overrides.price_vnd`: `bigint`, kiểm 0–999.999.999.999 (đồng nguyên). |
| Đơn giá nhập | `purchase_receipt_lines.unit_price_minor`: `numeric` **không ràng buộc scale ở DB** sau migration 026; luồng workspace giới hạn đầu vào 12 chữ số nguyên + tối đa 6 chữ số thập phân; luồng cũ chỉ số nguyên. `null` chưa nhập khác 0. Tính toán dùng BigInt scale 1.000.000, không đổi kiểu cột/historic data. |
| Giá vốn mỗi đơn vị | `stock_balances.avg_cost`, `stock_movements.unit_cost`, `stock_movements.avg_cost_after`, `receipt_last_purchase_costs.cost`, `purchase_return_lines.stock_unit_cost`: `numeric(18,6)` (12 chữ số nguyên, 6 thập phân). |
| Tiền chứng từ & quỹ | `receipt_last_purchase_costs.net_vnd`, công nợ và `cashbook_cash_entries.amount_vnd`: `numeric(18,0)`, VND nguyên; công nợ/thu chi có dấu. Giá gốc bán trên dòng phiếu/hóa đơn là `numeric(18,0)`, giữ snapshot. |
| Giá trị vốn tổng và chênh lệch trả nhập | `purchase_returns.stock_cost_vnd`, `purchase_returns.purchase_difference_vnd`: `numeric(30,6)` để giữ chi phí tổng chính xác trước trình bày VND. |

Đơn giá nhập/cost đến 6 chữ số nhỏ hơn 1 đồng; thành tiền chứng từ half-up tới đồng và chiết khấu phân bổ dồn phần dư xác định. Không chuyển `bigint` hoặc `numeric` sang float khi tính tiền. Màn Thiết lập Quản lý tiền tệ hiện chỉ đọc và tách định dạng VND nguyên/giá có phần thập phân. Test đọc schema thật để giữ đúng kiểu, test đơn vị tính tiền workspace đã có ca half-up, phân bổ và null/0.

## Chỉ mục lịch sử thao tác · Migration 070

Ba B-tree sắp theo `created_at DESC,id DESC` để trang ổn định; với bộ lọc người thao tác hoặc đối tượng, khóa dẫn đầu là `actor_id` hoặc `entity_id`. Không thay đổi log hoặc API, không thêm quyền/endpoint lịch sử ngoài phạm vi này. `down` chỉ xóa chỉ mục; không xóa audit.

Đo PostgreSQL local thử trên **100.000 bản ghi tổng hợp** theo 100 actor và 1.000 đối tượng, thời điểm tạo tăng một phút mỗi dòng; mỗi truy vấn lấy 50 dòng mới nhất, có điều kiện thời gian. Chạy `ANALYZE` trước và sau; 3 lần EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) mỗi hình dạng, trung vị Execution Time, không ép planner. Shared blocks tính hit + read trên nút gốc của lần đo giữa.

| Hình dạng | Trước (ms / blocks) | Sau (ms / blocks) | Index tự chọn |
|---|---:|---:|---|
| Thời gian | 13,101 / 1.630 | 0,069 / 5 | audit_logs_created_at_idx |
| Người thao tác + thời gian | 13,654 / 1.630 | 0,112 / 53 | audit_logs_actor_created_at_idx |
| Đối tượng + thời gian | 13,597 / 1.630 | 0,128 / 53 | audit_logs_entity_created_at_idx |

Kết quả 50 dòng của từng truy vấn giống trước/sau; down/up giữ 100.000 dòng. Đây là một phép đo local với dữ liệu thử, không phải cam kết p95 production. Tạo index trong transaction có thể khóa ghi; cần đo thời gian/dung lượng trên staging và chọn cửa sổ rollout trước khi làm DB thật.

## Kiểm chứng

`corepack pnpm exec vitest run tests/integration/audit-log-indexes.test.ts tests/unit/receipt-workspace-money.test.ts --no-file-parallelism --hookTimeout 120000 --testTimeout 180000 --reporter=verbose --disableConsoleIntercept`

DB loopback tên hậu tố `_test`; tạo/drop schema riêng. Không thay đổi bảng/cấu hình sản xuất, chưa nghiệm thu chủ shop, chưa đẩy PR.
