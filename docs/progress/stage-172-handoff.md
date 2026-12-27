# Bàn giao chặng 172 — 26/12/2026

**Phạm vi:** Store, nhánh `feature/stage-172-report-acceptance` từ main `039422535ee8889c84fda289cb246b0f4afc88ea` sau [PR #100](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/100) đã được chủ dự án review/merge. [CI main Store](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/51958755611) và [Origin two-system](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/51958755606) xanh. Một nhánh, một PR; không sửa repo Origin, merge, deploy, đổi công thức tiền/nợ/tồn/giá vốn hoặc quyền. Chỉ mẫu tổng hợp và DB local *_test.

## 172.1–172.4

| Việc | Kết quả kỹ thuật / chứng cứ |
| --- | --- |
| 172.1 | [DEC-172-001](../../docs-spec/07-management/decision-log.md): 12 Hoãn đúng plan. Giữ bố cục, ngày/kỳ hiện hành và không bịa dòng nguồn ảnh thiếu. Biểu đồ lợi nhuận gộp đang vẽ doanh thu thuần, thêm nhãn ngay trong chart. `tests/ui/stage-172-chart-label.spec.ts` “172.1 AC-RSALES-021: gross profit chart explicitly labels net sales, not gross profit” 1/1. |
| 172.2 | AC-REPORT-009/013 Đạt: tên từ hồ sơ tại thời điểm lập snapshot, đồng nhất màn/CSV/XLSX/PDF/in; đọc hoặc xuất snapshot cũ giữ tên cũ, lập lại dùng tên mới. Chỉ tên cửa hàng, không cấp Staff quyền hồ sơ Admin. Ký tự tiếng Việt &amp; dấu đặc biệt hiện nguyên văn (PDF thực: “Mỹ phẩm &amp; &lt;Thử&gt; "Đẹp" · Cuối ngày · Bán hàng”), escape HTML và cells. OpenAPI/client sinh lại. FE kiểm ngày đảo/thiếu/>31 ngày, giờ sai/equal/thiếu cặp/multi-day trước gọi API kể cả đổi mode/kỳ; lỗi cạnh trường, giờ kết thúc 24:00 hợp lệ. RED test cũ thật (storeName undefined/HTML hard-code; UI chưa cảnh báo), GREEN 14/14 unit+PG mục tiêu; Chromium/API/PG 2/2 gồm rename, Excel/CSV/print và zero invalid POST, một valid POST. 390/768/1440 viewport. Tên test đầy đủ I172-H, U172-H, E172-H1/H2 trong ma trận. |
| 172.3 – phương thức/lọc | E172-F thật PostgreSQL và Chromium 1/1: 2 POS nhanh/thường mỗi30k, delivery33k gồm phí3k, nhận quỹ60k, COD chưa thu; doanh thu hàng90k, POS60k/delivery30k. Seller A60k, A OR B90k, AND khách trùng tên theo ID60k/30k đúng; chuyển mode bỏ lọc không liên quan; phiếu quỹ không đổi khi report. AC-REPORT-014 đạt Then chọn đúng ID, UI vẫn select (không riêng search mã/SĐT). |
| 172.3 – tiền/đơn vị | I172-M1–M3 thật API/PG 3/3, UI172-M1–M4 Chromium/API fixture 4/4: giữ giá lịch sử100k dù catalog120k, không cộng Chai/Hộp, góp vốn2m/chuyển quỹ500k không thành doanh thu. Trả NCC37k không vào báo cáo trả khách260k, thực hoàn100k/còn160k/giảm nợ0 riêng; mapping phí trả còn Pending SCR-REPORT-002:73. 13.189.300 −2.235.000 =10.954.300, ngày04/12 âm−2.235.000, trục zero ngang giữ trái/hover đúng; tỷ suất tại doanh thu 0/âm N/A, lỗ50k khi bán100k/vốn150k. UI dùng đúng số đã kiểm DB, không nhận là xuyên UI trên API thật cho bốn ca này. |
| 172.3 – trả/Top | I172-R1–R3 API/PG 3/3, UI172-R1/R2 Chromium/API fixture 2/2: hai phiếu trả cùng hóa đơn 26.999 chia 9.000+17.999 chính xác, replay từng khoản hoàn một lần, POST cancel/DELETE 404 và UI không đường hủy DEC-CXL-001. Giá 0 bán/trả không chia 0 hoặc tạo refund. Lọc nhóm cha/con chồng lặp tổng50k một lần, Chưa nhóm30k, toàn bộ80k, API đa nhóm 422 giữ gate; hai Top cập nhật lọc/gộp, tie ổn định, không xuất riêng. AC-RGOODS-016 đạt sau sửa review, xem mục dưới. |
| 172.3 – gate | I172-G1–G4 API/PG 4/4, UI172-G1–G4 Chromium/API fixture 4/4: phiếu thu100k/chi25k đúng báo cáo thu chi75k, form thu/chi không link tài chính cũ. VAT/đổi hàng/loại hàng/unit ngoài contract 422, route đổi hàng 404; trả khách759k và hóa đơn mới39k riêng không suy đã hoàn720k. Pending delivery39k giá vốn N/A, không bịa giá vốn; không có link product Pending, Staff report-only bị cấm truy cập catalog/full goods (403 và UI redirect), không bypass quyền. Không dựng fixture lịch sử thiếu unit bất khả thi qua API hiện tại. |
| 172.4 | [DEC-172-002](../../docs-spec/07-management/decision-log.md) xác nhận danh sách Vận đơn mở từ Quản lý giao hàng là báo cáo chi tiết. `tests/e2e/delivery-workspace.spec.ts` “172.4 AC-DEL-36: đổi trạng thái tại Vận đơn, tải lại báo cáo và hóa đơn không đổi tiền kho” trên Chromium/API/PG thật, 3/3 cả suite. PENDING→PICKING v2, overview PENDING1→0/PICKING0→1, chart/list/hóa đơn tải lại cùng ID và state; COD33k gồm phí3k, chưa thực thu, tổng không đổi. 11 bảng kho/tài chính so đầy đủ từng dòng byte-identical; stock3, movements3, cash30k, entries5, invoices3, COD allocations2. Test cũ date filter có race điều hướng (đọc Đến ngày cũ); thêm chờ URL/value đúng, không nới timeout/giảm assertion. |

## Ma trận và đề nghị nghiệm thu

[Ma trận 127 AC báo cáo](stage-171-reports-matrix.md), từ điển tên test nguyên văn đến file trong mỗi dòng:

| Nhóm | Tổng | Đạt | Chưa đạt | Hoãn |
| --- | ---: | ---: | ---: | ---: |
| Cuối ngày | 41 | 40 | 0 | 1 |
| Bán hàng | 43 | 27 | 0 | 16 |
| Hàng hóa | 43 | 27 | 0 | 16 |
| **Tổng** | **127** | **94** | **0** | **33** |

Từ 70/36/21 tại 171: 12 chuyển Hoãn theo DEC-172-001, 24 đạt thêm (AC-RGOODS-016 đạt sau sửa review). Không tự mở bốn báo cáo hoãn hay đổi layout. [Ma trận Bán hàng 384](stage-152-sales-acceptance-matrix.md): **338 Đạt / 0 Chưa đạt / 46 Hoãn**; hàng hóa 544 và Dashboard 58 giữ kết quả chặng trước.

Đề nghị chủ dự án nghiệm thu kỹ thuật BE-16/FE-14 (AC-DEL-36), BE-23/FE-20, BE-24/FE-21, BE-26/FE-23 trong phạm vi quyết định. Không tự nghiệm thu mã việc, UAT khách, máy in, dữ liệu thật, production. DATA-01/02, chặng159/161/162 và Go giữ gate riêng.

## Kiểm thử tích hợp trước khi push

- `corepack pnpm lint` exit 0; `corepack pnpm typecheck` exit 0 (3 workspaces).
- `corepack pnpm test:unit`: **174/174** (40 files, 9,93 s).
- `corepack pnpm api:generate`: exit 0, generated client không diff.
- `corepack pnpm build`: exit 0, 343 modules, JS 1.291,00 kB (gzip347,52 kB). Warning chunk >500k như trước, không tăng ngưỡng.
- `corepack pnpm test:integration --hookTimeout 90000 --maxWorkers 2`: **526 pass / 2 conditional skip / 0 fail** (109 file pass, 1 skip; 314,60s), PostgreSQL18.4 và RustFS mẫu riêng.
- `corepack pnpm test:ui --workers=3 --reporter=list,json`: **523/523**, 0 skip/flaky/unexpected, 577,13s (27/12 sau khi máy online lại). Lượt 26/12 mất kết nối lúc quan sát 427/523 chưa thấy lỗi, không tính lượt đó đạt; lượt chạy lại trọn bộ exit 0, JSON stats kiểm đúng.
- `node tests/fixtures/run-sales-return-e2e.mjs`: **10/10**, 28,2s; 5 báo cáo hiện hành, 2 trả hàng, 3 ca 172 mới; actual Chromium/API/PG, không skip/flaky.
- `node tests/fixtures/run-delivery-e2e.mjs`: **3/3**, 16,3s; actual Chromium/API/PG, gồm AC-DEL-36, không skip/flaky.
- Toàn bộ lệnh trên exit 0 trước push; hai workflow CI tiếp tục kiểm đúng head.
- CI cuối sẽ báo theo đúng head PR; local và CI ghi riêng.

## Sửa sau review PR #101

- **Lọc sai trên màn hẹp:** thông báo nằm trong bảng lọc đang đóng, số liệu và nút xuất của lần trước vẫn còn. Nay lọc sai thì mở bảng lọc, ẩn số liệu cũ. Test mới `tests/ui/stage-172-invalid-range.spec.ts` ở 390 và 1440.
- **Trùng tên:** ô chọn khách, người bán, người lập và file xuất hiện thêm mã khách hoặc mã nhân viên khi trùng tên, thay cho tiền tố ID. Không có mã thì vẫn dùng tiền tố ID.
- **AC-RGOODS-016:** Top tiền của báo cáo Hàng hóa hiện đơn vị bán; bỏ dấu "·" thừa trước tên nhóm. API thêm trường tùy chọn `top10[].unit`.
- Không đổi công thức tiền, nợ, tồn, giá vốn hoặc quyền.
- Kiểm lại: lint và typecheck exit 0; unit 174/174; integration báo cáo và chặng 170–172 27/27; UI có liên quan báo cáo 142/142; Chromium/API/PG trả hàng và báo cáo 10/10.
