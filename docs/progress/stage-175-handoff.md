# Bàn giao chặng 175 — 28/12/2026

- Nền `76d728d` (#106 và #108 đã merge), Store CI `52270181920` và Origin `52270181923` xanh trước khi tạo nhánh. Không sửa main.
- Nhánh `feature/stage-175-report-modes`; ADR DEC-175-001–003, commit đầu `0a5062c`; không cần migration 127–128.
- 175.1 `01964a8`: Giảm giá hóa đơn xác minh snapshot bằng pricing kernel; không cộng lại phân bổ toàn đơn, không suy từ bảng giá, N/A khi thiếu bằng chứng; tỷ lệ N/A khi giá trị gốc 0. Nhân viên dùng cùng nhóm ID và nguồn `EMPLOYEE_SALES` của 173.
- 175.2 `05f2ebf`: Lợi nhuận hàng hóa từ cùng event và chứng minh biến động/giá vốn lịch sử với Bán hàng, kiểm toàn bộ chứng từ trước lọc SKU. Hàng hỏng không hoàn nhập COGS; thiếu giá vốn N/A; không thay công thức ghi sổ.
- 175.3/4 `1716ebe`: giá trị kho as-of theo prefix ledger/version, giữ tồn âm, SKU ngừng và số thập phân 6 chữ số; hôm nay khớp Dashboard. Tổng xuất nhập, chi tiết 9 loại theo sổ, tồn đầu + nhập − xuất = cuối. Không đọc nháp/cọc/thu chi như biến động; nguồn chứng từ có kiểm chứng; kho không có nguồn hợp lệ báo 409.
- 175.5 `fc0244f`: cùng dữ liệu đổi hàng/Trả nhanh/hàng hỏng; 13 chế độ doanh thu khớp, chi phí/lợi nhuận đối chiếu; không tạo thu/chi giả. Không gán người xử lý trả nhanh làm seller gốc.

## Kiểm chứng kỹ thuật

- Test-first snapshot: 2 ca mới đỏ trên baseline (BigInt thập phân và thứ tự/ẩn tổng quantity), sau sửa 10/10; snapshot/export/goods unit mục tiêu 19/19.
- `tests/integration/stage-175-sales.test.ts` và `stage-174-exchange.test.ts` mục tiêu 19/19 trên PostgreSQL; suite cũ sales/goods đã chạy ở vòng trước. `tests/integration/stage-175-inventory.test.ts` 6/6 trên PG, gồm lịch sử, cutoff, thiếu cost, hiện tại khớp dashboard 20.330242, 9 loại ledger, nguồn liên kết, quyền, xuất CSV/XLSX, không ghi tiền/kho. Fixture lỗi ban đầu đã sửa đúng API, không nới điều kiện.
- Worktree/DB/storage riêng, chỉ dữ liệu mẫu. Không nghiệm thu thay chủ dự án, không merge/deploy/in máy thật.
- Baseline 40.000 hóa đơn (30.000 POS/10.000 giao), 10.000 SKU, 5.000 khách, 52.000 biến động, tồn 162.000 = ledger; quỹ 470 triệu. 30 mẫu HTTP mỗi case; kết quả sau cùng, full suite và CI sẽ ghi ở phần bàn giao cuối.

- `64fbddb` nối sáu mode với OpenAPI/client sinh, UI cùng Viewer, Admin gate, snapshot decimal và thứ tự chi tiết. `177260f` cấu hình cổng UI qua env (mặc định không đổi) để không dùng/đụng server cá nhân cổng 5174/5176; chạy local 5274/5276.
- `4f99c71`: bỏ settlement không cần cho nhóm sales/profit, giữ nguyên projection; 20/20 PG mục tiêu đạt, một suite 173 không collect vì import fixture mới đang chỉnh, đã được sửa và chạy trong hồi quy riêng. `1c174c7`: dùng chung bốn nhánh xác minh nợ full-history, PG 23/23 (3 file). `8819bb5`: expand snapshot phiếu nhập một lần/phiếu, thiếu/trùng ID N/A, không nhân số lượng; stage173 12/12 sau sửa.
- `0535b3b`: `tests/ui/stage-175-report-modes.spec.ts` 4/4 (Admin 390/768/1440, Staff all six denied). 6/6 ca gate/Top10 cũ đạt ở lượt target; ba ca mới lỗi locator Kỳ lúc đầu đã sửa theo combobox accessible, không tăng timeout. E2E `eee284c`: `175: real Admin six new report modes, sale discount, seller alias, goods profit, as-of and movement export` cùng 12 ca sales/returns/reports khác trên API/PG thật: **13/13**, 46,6s. Ca 175 có 20k trước giảm, giảm dòng2k+giảm phiếu1k=3k, net17k, cost2k, LN15k, tồn3×1k=3k; CSV/XLSX/PDF/print cùng snapshot, link phiếu nhập đúng. Không in máy thật.
- Local `lint` exit0, `api:generate` exit0 + generated diff sạch, `typecheck` 3 workspace exit0, `test:unit --maxWorkers 2` **178/178** (40 file), `build` exit0 (cảnh báo Vite chunk >500k vẫn có). Full integration: **564 đạt, 2 skip có điều kiện, 0 fail** (113 file pass, 1 skip; 421,76s), exit0. Full UI được chạy trên CI của PR và local cổng riêng; chưa ghi kết quả nếu chưa kết thúc. CI chưa chạy tại lúc commit này; chưa tự nghiệm thu.
- [Benchmark 175.6](stage-175-performance.md): 29 ca x30 lượt, exit0, 26 hash và count trùng vòng trước, 9 hash baseline main trùng; 6/6 mode mới p95 <500ms: Giảm giá101,87; Nhân viên43,3; Lợi nhuận hàng hóa146,48; Giá trị kho406; Xuất nhập tồn313,17; Chi tiết304,1 ms. Công nợ khách365,97 và Hàng nhập NCC tháng có 10k dòng254,04ms sau tối ưu, cùng hash. Bán hàng thời gian373,81 ms, LN gộp374,65 ms, so main399,03/363,21ms. Riêng Cuối ngày Bán hàng 547,31ms (main lần đầu811,3ms, đối chứng498,31ms) chưa xác nhận ổn định <500ms, p50 tương đương, dữ liệu đúng. Không tuyên bố toàn bộ báo cáo đạt mốc hoặc số đo VPS.

## Sửa sau review — 28/12/2026

- Đã gộp `main` có PR 109.
- Các báo cáo lợi nhuận ghi rõ số đơn giao chưa lấy hàng khi lợi nhuận hiện N/A; cách tính không đổi. File xuất và bản in có cùng ghi chú.
- Xuất nhập tồn chi tiết ghi "Tồn đầu kỳ" thay cho chuỗi ID.
- Khi sổ kho lệch, câu báo nêu mã hàng cần đối soát (tối đa 5 mã).
