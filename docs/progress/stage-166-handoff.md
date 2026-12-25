# Chặng 166 — Bàn giao đối chiếu nghiệm thu

Nhánh `feature/stage-166-acceptance-closure`, base `d82127d` (main Store đã ghép PR 86 và 87). Chỉ Store, không sửa Origin, không dùng dữ liệu thật, không deploy, không đánh dấu Schedule hoặc PM-15. Trong lúc thực hiện, chủ dự án đã ghép PR #88 UI vào main e00e371; các file PR #88 không trùng với phần thay đổi chặng này. Giữ nhánh đã kiểm, không tự ghép/chỉnh UI của chủ dự án. Bằng chứng browser local chạy trên base d82127d và mã 166, chưa chạy lại toàn bộ thao tác sau UI #88; CI PR sẽ kiểm hợp nhất vào main.

## Kết luận

- **166.1:** lọc khoảng nợ p95 664,55 → 456,65 ms; hóa đơn bật tổng Còn phải thu 1.421,22 → 664,70 ms, còn quá 500 ms. Cả hai SHA-256 nguyên payload trước/sau khớp; 5.000/5.000 nợ scalar khớp. Mốc không nới; xem [bằng chứng hiệu năng](stage-166-performance.md).
- **166.2:** sửa bốn lỗi xác nhận bằng ca đỏ trước sửa, xanh sau sửa. Các bài bắt buộc về tiền/nợ/tồn/quyền có kết luận và bằng chứng; phần giao diện/điều kiện chưa có đề nghị hoãn hoặc còn mở, không giả đạt.
- **166.3:** 544 dòng AC/TC/EC hàng hóa, giá, NCC, nhập, trả nhập, kiểm kho, thiết lập giữ nguyên; không còn dòng “Chưa có ca chạy”. Từ 209 Đạt/314 Chưa đạt/21 Hoãn đến **449 Đạt, 18 Kiểm tay, 46 Thiếu giao diện, 10 Đề nghị hoãn, 21 Hoãn đã chốt** sau kiểm tay. 10 mục HH riêng: 6 Đạt, 3 Thiếu giao diện, 1 Đề nghị hoãn. Ma trận bán hàng 384 dòng: Chưa đạt 230 → 128; đối chiếu phần tài chính và quyền, không cố đóng phần UI. RET chỉ duy trì ở ma trận 150, hồ sơ 149 dẫn sang.
- **166.4:** 12/12 việc dùng thử qua UI thật trên cùng project HTTPS mẫu qua các lượt, 4/4 PDF A4 dưới Staff tải được, 67/85 mã kiểm tay đủ, 18 mã còn điều kiện chưa kiểm. Tồn 3.499 = ledger, quỹ 755.000đ, nợ POS 50.000đ, nợ NCC 175.350.000đ. Chưa UAT khách hoặc máy in thật; hướng dẫn đã sửa. [Bằng chứng 12 việc và từng nhóm kiểm tay](stage-166-trial-proof.md).
- **166.5:** [Hồ sơ đề nghị nghiệm thu](stage-166-nghiem-thu.md) riêng, không thay chủ dự án quyết định.

## Bảng trước/sau theo mô-đun

### Hàng hóa, mua hàng, kiểm kho (544 dòng + 10 HH riêng)

| Mô-đun | Số dòng | Trước Đạt / Chưa đạt / Hoãn | Sau Đạt / Kiểm tay / Thiếu UI / Đề nghị hoãn / Chưa đạt / Hoãn |
|---|---:|---|---|
| Danh sách Hàng hóa | 53 | 14 / 36 / 3 | 44 / 0 / 4 / 2 / 0 / 3 |
| Thiết lập giá | 25 | 9 / 16 / 0 | 15 / 0 / 8 / 2 / 0 / 0 |
| Nhà cung cấp | 42 | 16 / 23 / 3 | 32 / 4 / 2 / 1 / 0 / 3 |
| Lập phiếu nhập | 29 | 8 / 21 / 0 | 27 / 1 / 0 / 1 / 0 / 0 |
| Danh sách phiếu nhập | 26 | 6 / 20 / 0 | 16 / 5 / 4 / 1 / 0 / 0 |
| Trả hàng nhập | 32 | 12 / 20 / 0 | 22 / 6 / 3 / 1 / 0 / 0 |
| Lập phiếu kiểm: AC | 23 | 8 / 15 / 0 | 21 / 0 / 2 / 0 / 0 / 0 |
| Lập phiếu kiểm: TC | 28 | 9 / 19 / 0 | 25 / 0 / 3 / 0 / 0 / 0 |
| Danh sách kiểm kho: AC | 82 | 21 / 57 / 4 | 68 / 1 / 8 / 1 / 0 / 4 |
| Danh sách kiểm kho: TC/EC | 99 | 26 / 62 / 11 | 74 / 1 / 12 / 1 / 0 / 11 |
| Thiết lập Hàng hóa | 105 | 80 / 25 / 0 | 105 / 0 / 0 / 0 / 0 / 0 |
| Mười mục Hàng hóa vẫn mở | 10 | 0 / 9 / 1 | 6 / 0 / 3 / 1 / 0 / 0 |

### Khách, đặt hàng, bán/giao/trả, sổ quỹ (384 dòng AC/TC)

| Mô-đun | Số dòng | Trước Đạt / Chưa đạt / Hoãn | Sau Đạt / Kiểm tay / Thiếu UI / Đề nghị hoãn / Chưa đạt / Hoãn |
|---|---:|---|---|
| customer | 50 | 16 / 25 / 9 | 26 / 0 / 0 / 1 / 15 / 8 |
| booking | 54 | 16 / 36 / 2 | 31 / 0 / 0 / 6 / 15 / 2 |
| invoice-create | 45 | 6 / 31 / 8 | 13 / 0 / 0 / 0 / 27 / 5 |
| invoice-list | 26 | 10 / 13 / 3 | 13 / 0 / 0 / 0 / 11 / 2 |
| delivery | 36 | 13 / 23 / 0 | 21 / 0 / 0 / 0 / 15 / 0 |
| sales-return | 57 | 19 / 34 / 4 | 35 / 0 / 0 / 0 / 16 / 6 |
| shipment | 38 | 11 / 27 / 0 | 17 / 0 / 0 / 0 / 21 / 0 |
| cashbook | 56 | 22 / 30 / 4 | 46 / 0 / 0 / 0 / 6 / 4 |
| system-acceptance-v1.0 | 22 | 10 / 11 / 1 | 19 / 0 / 0 / 0 / 2 / 1 |

## Lỗi đã sửa

| Mã | Tái hiện | Sửa và kiểm chứng |
|---|---|---|
| AC-BOOK-42 | Admin sửa phiếu đang mở từ 100.000 cọc sang tổng 120.000 bị từ chối | Cho phép tổng ≥ cọc khi Admin; tổng 90.000 bị chặn, cọc/quỹ/tồn không đổi, Staff không suy ngược cọc. `stage-166-booking-customers.test.ts` ca “AC-BOOK-42 refuses a total below the existing deposit and preserves deposit on a valid Admin edit” |
| AC-BOOK-45 / Còn phải thu | Phiếu cọc đủ lập hóa đơn không thu lần hai nhưng chi tiết nợ hiển thị N/A | Chi tiết dùng cùng điều kiện tiền đã thu của danh sách để trả 0 khi đã đủ, dữ liệu thiếu vẫn null và Staff ẩn. Ca toàn cọc 303.300đ trong cùng suite |
| PRD-AC-10 / ADR0011 | Workspace nhập mới, picker và file nhập loại SKU ngừng bán, trái ADR | Cho phép nhập SKU ngừng nhưng giữ kiểm đơn vị/quy đổi và quyền; thêm trạng thái vào hai phản hồi, sinh lại client; POS bán mới vẫn chặn, kiểm kho/trả nhập/giá snapshots không đổi. Sau review: màn lập phiếu nhập hiện nhãn “Ngừng kinh doanh” ở ô tìm, dòng hàng, phiếu tạm mở lại và xem trước Excel (`receipt-workspace.spec.ts`). `stage-166-goods-price.test.ts`, hồi quy `receipt-draft-workspace.test.ts`, `receipt-workspace-post.test.ts` |
| HH38 / ADR0011 | Hai ca HTTP hợp lệ chuyển phiếu OPEN đã có SKU vừa ngừng sang POS/giao đều 409 | Chỉ cho phép dòng snapshot do server đọc từ phiếu OPEN đang khóa; dòng mới, draft mở sau ngừng, giả bookingLineId, đơn vị không bán trực tiếp hoặc thiếu tồn vẫn chặn. `stage-166-sales-acceptance.test.ts`: 2/2 ca đỏ→xanh; `local-pos-source.test.ts` bổ sung đối chiếu thiếu tồn đúng nguyên nhân, không mất tồn/cọc |

Không đổi công thức tiền/giá vốn/nợ để đáp ứng test; không thêm migration. Các sửa trên áp dụng quyết định đã chốt.

## Tiêu chí hoãn, chủ dự án đã duyệt 25/12/2026

18 tiêu chí dưới đây đã duyệt khi review PR 89, ghi ở DEC-166-001. Bảng số liệu phía trên là lúc bàn giao, khi còn ở cột Đề nghị hoãn; hai ma trận nay ghi Hoãn.

- PRD-AC-11: điều chỉnh vốn độc lập qty=0 chưa mở theo ADR0019; liên kết nguồn giao còn thiếu. PRD-AC-15: quy cách hiển thị nhóm cha không quy đổi chung đang chờ chốt.
- AC-PRICE-08/10: phạm vi người tạo và chế độ cảnh báo/giới hạn membership chưa có cấu hình; giá hợp lệ, fallback và snapshot đã kiểm.
- SUP-AC04: thiếu bộ lọc khoảng tổng mua/nợ; số mua gộp/ròng và nợ đã đối chiếu.
- AC-IMP2-29, AC-IMP-25: phần thiết lập giá trong nhập, VAT, tem/gear và mẫu chưa đặc tả (ADR0018/0012). RET-AC29: in tự động/nhiều bản và máy in thật chờ khách.
- AC-IC-078: sinh điều chỉnh tự động FT-IC-018 đã hoãn; EC-IC-032: quyền thu hồi giá vốn Staff không có trong catalog quyền (chỉ Admin), không thêm quyền.
- HH44: dữ liệu thật, staging, phục hồi ngoài VPS, máy in và Go (159/161/162) ngoài đợt.
- CUS-AC029: lọc loại giao dịch lịch sử chưa có. AC-BOOK-24/27/35/37/41/43: phần menu/tách dòng, phím/chức năng giỏ, Gộp/Kết thúc, màn tiền thừa và đổi khách trên phiếu mở còn chưa có; các chặn tiền/nợ đã kiểm. Xem lý do cụ thể từng dòng trong [ma trận 152](stage-152-sales-acceptance-matrix.md).

## Phần còn mở

- Không đạt mốc p95 tổng Còn phải thu, không bỏ kiểm nguồn tiền.
- 18 AC/TC còn điều kiện Kiểm tay: SUP-AC08/11/12/21; AC-IMP2-05; AC-IMP-01/03/14/21/26; RET-AC01/02/03/06/08/27; AC-IC-040/TC-IC-015. Quan sát phần đã làm và điều kiện fixture chưa đủ ở [166.4](stage-166-trial-proof.md#kiểm-tay-theo-ma-trận).
- 46 dòng mã hàng/mua/kiểm kho thiếu phần giao diện. HH30/33: thẻ kho/chi tiết thiếu liên kết chứng từ giao/nhận trả, không tạo liên kết giả; HH38: thiếu cảnh báo SKU ngừng trên phiếu đặt/giao đang mở và màn lập trả hàng nhập dù xử lý đã đúng. Chi tiết từng dòng: [ma trận 150](stage-150-acceptance-matrix.md).
- 128 dòng bán hàng còn Chưa đạt (đa số UI/chưa kiểm toàn điều kiện; không suy tất cả là UI). CASH-003 hiển thị dấu chi; CASH-040 chưa xác nhận từ hai màn khác nhau; các mục như chuyển đổi/đổi khách/lọc loại giao dịch được ghi riêng. Không sửa giao diện trong chặng này.
- Không làm bốn báo cáo chặng 167, data 159, staging 161, deployment 162.
- Người dùng nghiệm thu PM-15, UAT khách và máy in. Không tự đổi trạng thái Schedule.

## Kiểm tra thực tế

- Lint toàn repo và typecheck cả 3 workspace chạy lại sau sửa cuối, unit 150/150 lần cuối, codegen khớp; production build local đạt và Docker API/worker/web build lại từ mã cuối có thay đổi nghiệp vụ. Typecheck/build không nới lời cảnh báo chunk lớn.
- 166.1: 4 suite PostgreSQL, 56/56. 166.2 từng nhóm: mua/NCC/trả nhập 5/5; hàng/giá + nhập hồi quy 11/11; kiểm kho 20/20 (7 suite); đặt hàng/khách 4/4; sổ quỹ 19/19 (6 ca kiểm lại sau bổ sung); bán/giao/trả 8 test mới, 45 ca hồi quy duy nhất qua 4 suite và lượt sửa expected-code theo ADR. Không cộng lặp các lượt chạy để tạo số test lớn.
- Trọn bộ integration local trên PostgreSQL/RustFS mẫu: **98/99 file, 474/476 test đạt, 0 thất bại, 2 skip theo điều kiện có sẵn** (Keycloak service-token cần ORIGIN_FIXTURE_ADMIN; logo/PDF cần CI hoặc MYA_BRANDING_TEST). Chạy `pnpm test:integration --maxWorkers=2`, 469,86 giây. Không coi skip là đạt; CI chạy các workflow tương ứng. Đã dọn project HTTPS và hai container fixture riêng sau test.
- CI chuẩn và ghép Origin sẽ được kiểm trên head PR; chỉ bàn giao sau khi workflow kết thúc. Không xem CI xanh là nghiệm thu.

## Hướng dẫn kiểm lại

`tests/performance/stage164.mts --group=debt-diagnose`, `--case="customer debt range|invoice receivable total"`, `--group=debt-proof` trên fixture TEST-08 tách riêng; xem [README benchmark](../../tests/performance/README.md).

`tests/fixtures/setup-stage164-trial.mjs prepare|build|start` tạo project dùng thử độc lập. Từ nhánh này chạy `node tests/fixtures/run-stage166-browser.mjs <đường dẫn JSON mẫu>` để bấm 12 luồng và nhóm kiểm tay. Các helper retry chỉ dành cho đúng project mẫu đã có kết quả lượt đầu; không chạy lại thu tiền nếu số dư đã đổi. Sau khi lưu bằng chứng, `setup-stage164-trial.mjs cleanup` chỉ dọn project mẫu đó.
