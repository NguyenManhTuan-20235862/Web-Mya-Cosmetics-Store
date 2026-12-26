# Bàn giao chặng 170 — 26/12/2026

**Phạm vi:** Store, nhánh feature/stage-170-store-complete tách từ main fb3720fdb09827c31ce52af99ccff8deddf1fa31 (PR #96/#97/#98 đã merge, hai CI main xanh). Mỗi nhóm commit riêng. Không sửa Origin, không đổi tiền/nợ/tồn/giá vốn/quyền, không deploy/merge, chỉ dữ liệu tổng hợp. Migration 118 duy nhất: cấu hình cột Thiết lập giá theo tài khoản, không sửa migrations đã merge.

## Kết quả từng việc

| Mục | Kết luận và bằng chứng |
|---|---|
| 170.1 Quản lý giao hàng | Kỳ nhanh VN 6 lựa chọn, 7 ngày gồm hiện tại; URL giữ kỳ khi Back. Cảnh báo link với asOf chung, toàn bộ tồn đọng không giới hạn kỳ, list/export cùng predicate, số đúng và mở đúng ID. Refresh lỗi giữ số và timestamp; thu COD xác nhận gộp, không allocation là null; không GTB. Lịch sử nguồn sự kiện chung, actor/time/from/to/reason, chỉ đọc. PG delivery-workspace + stage-163-delivery-directory 25/25 và ca mở rộng permission/export 1/1, UI stage-170-delivery.spec.ts 10/10 liên quan và 3/3 lượt cuối 390/768/1440. |
| 170.2 Khách/vận đơn/đặt/POS/quỹ | CUS-AC008/010: gender null có trong All, địa chỉ PROFILE/SHIPPING active EXISTS, dedup dòng/tổng/export, xác nhận cặp tỉnh/phường; quyền sensitive bắt buộc kể cả API. PG customer-directory-http 11/11, UI 26/26. SHIP-17: tên khách không dấu + mã hóa đơn AND, permission scope và export tương ứng. BOOK-21: history signed cọc/hoàn sau đóng kèm thời gian/người/phương thức/trạng thái Admin readonly. INV2-26: dòng mới lên đầu, SKU/đơn vị trùng tăng lượng. CASH-023: voucher Save & Print requestId/replay, khi PDF pending/error/blocked vẫn mở lại từ voucher; không post lại, không đánh dấu Đã in. PG cashbook-workspace 14/14; UI 30/30 gồm 9 mới ba độ rộng và 21 hồi quy. |
| 170.3 41 mã | [Audit từng mã](stage-170-audit-evidence.md). Runner thực Fastify/PostgreSQL/RustFS/Vite/Chromium trên bản ghép, lần cuối 31/31 probe pass, 19 mã đề nghị Đạt và 22 Chưa đạt toàn điều kiện. Lần trước locator cảnh báo cũ không khớp link mới; reset fixture, sửa đúng selector link và số đếm rồi chạy trọn. CUS-AC022 từ chối địa chỉ thiếu; DEL-18 retry lấy hàng không xuất lần hai; SRET-27 chưa nhận không tăng tồn; INV-018 Staff chỉ đúng delivery và null tiền/nợ nhưng thiếu đúng 2 tab nên vẫn Chưa đạt. Không tự đổi các quy tắc Pending. |
| 170.4 In | Test PG stage-170-print-readonly.test.ts “170.4 saved booking, customer receipt, return and shipment print reads never post or mutate business rows, pending, error and repeated ready PDFs” qua actual booking open, chuyển POS, thu nợ, trả POS và shipment/delivery. Pending PDF 409, lỗi object Body 503, GET lại hai lần bytes PDF thật/Staff 403; snapshot đầy đủ 14 bảng business/audit giữ nguyên sau GET. Worker chỉ thêm audit document.pdf_ready hợp lệ, không ghi nghiệp vụ. Native Chrome Print→Cancel trên 4 PDF mẫu thực, chi tiết dưới. AC-BOOK-51 giữ Chưa đạt vì native không phải trên đúng invoice chuyển phiếu trong cùng chuỗi. |
| 170.5 Thiết lập giá | 6 tiêu chí chức năng: matrix SKU×đơn vị, giá chung, 10/20/50/100 mặc định20, cột nhiều bảng riêng (không thuộc trống), nhóm đa chọn gồm con, tồn 4 loại, 5 so sánh giá chung với giá vốn/nhập cuối (null không khớp), cột lưu user Tồn mặc định tắt. Admin API; test đổi A12k→14k B/chung giữ nguyên, stale 409, Staff 403, stock không đổi; test price-list-workspace 8/8, stage-145-security 8/8. UI stage-170-price-matrix 3/3, 8/8 PR97 cũ. Migration 118 có up/down; codegen khớp. Benchmark phía dưới. |
| 170.6 Tổng quan | Tooltip đầy đủ hover/tap/keyboard 390/768/1440; cùng kỳ tháng trước cắt đúng đến cuối tháng ngắn (31/03→28/02) với test PG/unit; khách lẻ, giao hàng đã trả, POS return, carrier 3 ra/2 tốt nhập/1 hỏng, tồn âm -3, tồn = ledger, bán thuần = Daily Goods. Unit 7/7 + PG 6/6 = 13/13, UI mục tiêu 7/7 gồm settings. AC-DASH-043 Hoãn DEC-170-001, không đoán phân bổ cấn nợ cấp SKU. [AC-DASH](stage-153-2-dashboard.md). |
| 170.7 Thiết lập khách/giao | Bảng 10 tiêu chí dưới, không mở phần đặc tả Pending. |
| 170.8 Trial | 15/15 một lượt, 6 PDF thật, ba vai trò Keycloak, đối soát lệch 0. p95 17/17. Full E2E booking/cashbook 7/7. Full integration/UI ghi ở cuối. |

## 170.4 — hủy in native Chrome, không gửi in

Tại 11:10–11:16 giờ VN, trên Chrome Windows dùng profile tách biệt chỉ mở PDF dữ liệu mẫu tải từ bản production-build trial. Đã quan sát và chụp màn hình Print preview thật có nút Cancel, bấm Cancel từng bản và chụp lại PDF còn hiển thị. Không bấm Print hay sử dụng máy in thật. Ảnh trạng thái trước/sau được chụp trong lượt thao tác Chrome; công cụ trả ảnh quan sát, không xuất file PNG riêng vào repository. Các PDF mẫu lưu ở test-results (gitignored), không đưa hồ sơ thật vào Git.

| Nguồn thực | Kết quả |
|---|---|
| PT000007 thu nợ khách 20.000 | Print 1 trang → Cancel → còn đúng PDF và 1 voucher trong DB. |
| VD000013 | Print 1 trang → Cancel → còn mã vận đơn, COD gộp 120.000, hoàn 100.000 giữ nguyên. |
| TH000004 trả giao | Print 1 trang → Cancel → phiếu đã hoàn 100.000 còn tồn tại, không rollback/post lại. |
| HD000015 POS đã thu 100.000 | Print 1 trang → Cancel → hóa đơn/giá trị/tiền còn nguyên. Đây là POS thường; API conversion từ phiếu đã kiểm trên PG nhưng không cùng source native này (AC-BOOK-51 giữ Chưa đạt). |

SQL read-only marker READY sau 4 Cancel: stock=ledger3.497, cash875.000, nợ NCC175.300.000, nợ POS50.000; PT000007/VD000013/TH000004/HD000015/DH000004 đúng mỗi 1 bản ghi, toàn bộ bất biến so với trial kết thúc. Không tự ghi Đã in. Test API còn kiểm lỗi PDF và in lại từ source chuyển phiếu.

## 170.7 — đối chiếu 10 FR-AC

| Mã | Kết luận | Bằng chứng/phần chưa có |
|---|---|---|
| FR-AC-CUS-01 | Đạt phạm vi | Route/gear Admin, không nhóm/loyalty/coupon/chăm sóc, policy khách không tác động NCC cùng tên; price riêng SKU/đơn vị. PG customer-directory-http, UI customer settings. |
| FR-AC-CUS-02 | Đạt | 6 trường được hỗ trợ, tên bắt buộc; policy version Admin, địa giới đúng; tên trắng/email/ngày sai từ chối, optional không buộc; UI switch. |
| FR-AC-CUS-03 | Chưa đạt toàn điều kiện | POS/booking dùng CustomerEditor; test stage-165-quick-customer, actual legacy/guest sale không bắt sửa hồ sơ (tồn -2, quỹ +20k, 2 voucher/2 invoice đúng một lần, ledger nợ không đổi). Import CUS-AC043/044 Hoãn 163.5, chưa kiểm đủ mỗi popup/mode; không tự mở import. |
| FR-AC-CUS-04 | Hoãn/Pending | Cảnh báo nợ P01–P04 chưa quyết định; không bật/cấm mua hoặc phát sinh tiền do chính sách. |
| FR-AC-CUS-05 | Đạt | Lưu 503 công tắc về cũ, retry/reload; PG Staff 403/anonymous401, audit actor/time/before/after đúng version; không thay tiền/nợ/tồn. |
| FR-AC-DEL-01 | Chưa đạt toàn điều kiện | Admin-only route/API, luôn bật giao hàng (không disable cả mô-đun), chưa có popup Xem chi tiết theo đặc tả, trang inline hiện có. |
| FR-AC-DEL-02 | Chưa đạt toàn điều kiện | UI stage170-dashboard.spec.ts ca POS default updates only new carts and respects a manual choice: giỏ cũ giữ mode đã chọn, giỏ mới theo default, không ghi tài chính; chưa có chế độ mặc định riêng trên phiếu đặt, không tự mở. |
| FR-AC-DEL-03 | Đạt phạm vi | Không bật tích hợp/OTP/HĐĐT Pending; COD thao tác tay chỉ Admin, API strict invalid field. |
| FR-AC-DEL-04 | Đạt | PG stage170-dashboard.test.ts “170.6 AC-DASH-035/044/046 and FR-AC-DEL-04: carrier out 3, good return 2 once, gap 1; inventory/report share ledger”: 2 tốt nhập, 1 hỏng không nhập, replay chỉ 1 movement +2, quỹ/COD không đổi. |
| FR-AC-DEL-05 | Đạt | UI lỗi lưu rollback, discard/navigation warning, double click một lần, load error không ghi; PG Staff GET/POST403, audit before/after actor/time CAS, không business writes. |

## 170.8 — Trial sản xuất-build HTTPS và đối soát

Dựng mới với setup-stage164-trial.mjs prepare/build/start từ commit 74f5ae7; mã server/web/OpenAPI ở f6caf0d không đổi trong commit audit/test/tài liệu. Thật Keycloak, API, worker, web, PostgreSQL, RustFS HTTPS loopback. Chạy đúng một lượt 15 scenario bằng run-stage169-browser.mjs test-results/stage170-trial-final.json --stage170-print, exit 0. Không chạy lại/chắp kịch bản.

| Việc | Kết quả mẫu |
|---|---|
| 01 Staff POS | HD000015, tồn -1/quỹ +100.000 |
| 02 Staff nhanh khách | 1 khách mới; trùng báo lỗi, giữ giỏ |
| 03 Staff đặt | DH000004, không tồn/quỹ |
| 04 Staff giao | VD000013 đúng trạng thái, pickup giảm 1 |
| 05 Admin COD | Gộp 120.000, phí 5.000 ghi riêng |
| 06 Staff nhận trả | TH000004, tồn +1/không hoàn tiền |
| 07 Admin hoàn | TH000004 hoàn 100.000 |
| 08 Admin thu nợ | 20.000, nợ POS 70.000→50.000 |
| 09 Nhập hàng | 2 hộp ×50.000, nợ NCC +100.000 |
| 10 Kiểm kho | KK000002, tồn +1 |
| 11 Sổ quỹ | 0 +970.000 -215.000 =755.000 |
| 12 Báo cáo | Sales 1.000.000→1.100.000, goods19 dòng, cash755k; dashboard130k→250k |
| 13 Đổi bảng giá | Hủy giữ 100k, xác nhận120k và ghi thật +120k/tồn -1 |
| 14 Trả nhập | Preview50k khớp hoàn thành, tồn -1/nợ NCC -50k |
| 15 Kiểm theo nhóm | KK000003 kiểm đúng tồn, cân bằng không chênh |

Cuối lượt stock=ledger3.497 trước/sau, per-SKU lệch 0; quỹ 620.000→875.000 (cash 760.000 + bank 115.000); POS nợ70.000→50.000, NCC175.250.000→175.300.000. Khách/đặt/giao/trả/kiểm 10/3/12/2/1 → 11/4/13/3/3. Báo cáo ngày bán 1.220.000, Thu chi875.000, dashboard net370.000; stock/cash lệch 0, nợ đúng delta. 6 PDF bytes thật: POS_INVOICE 26.430; SHIPMENT27.705; DELIVERY_INVOICE28.018; DELIVERY_SALES_RETURN26.605; BOOKING26.202; CASH_RECEIPT22.533. Không phải số dư thật, không nghiệm thu khách hay máy in.

## Benchmark

stage170.mts + stage170-price-seed.sql: guarded mya_stage164_170_test, 10.000 SKU, 5.000 khách, 7.500 địa chỉ (2.500 khách cùng vùng có 2 địa chỉ), 40.000 invoice, 10.000 shipments và 9.000 overrides 2 bảng. Stock=ledger162.000, per-SKU error0, cash470m, POS debt20m, NCC0 trước/sau giống nhau. 30 mẫu/ca; 17 ca × 30 = 510 mẫu, 100% HTTP200, hash payload mỗi ca không đổi. Kỳ trước có 15 ca đạt; lượt cuối thêm select AND đúng 1/sai 0 và chạy đủ 17. Không đo chung lúc chạy test khác, không đổi ngưỡng 500ms.

| Nhóm | p95 (ms) |
|---|---|
| Khách | tỉnh32,94; phường30,56; deep39,23; vùng+gender32,41 |
| Vận đơn | first19,44; deep34,98; tên53,09; AND rộng69,25; AND 1 dòng108,04; sai AND67,53 |
| Thiết lập giá | chung15,87; nhiều18,81; deep26,49; tồn18,11; nhóm cha+dưới min18,66; vốn22,36; nhập cuối31,48 |

**17/17 p95 <500ms**, cao nhất108,04ms. Chỉ local synthetic, không suy VPS/production.

## Ma trận và phần chưa đạt

- Sales 384: 318 Đạt, 23 Chưa đạt, 43 Hoãn; 37/66 nâng Đạt, 6/66 Hoãn DEC-170-001, 23/66 nêu rõ phần thiếu. 23 còn lại gồm CUS-AC047; AC-BOOK-51; POS 8 mã (01,03,11,13,19,28,33,36); Invoice 6 (001,006,015,018,023,024); Delivery32/36; SRET01/08/13; SYS19/21. Xem từng dòng ma trận. Không tự nghiệm thu các gap, đặc biệt AC-INV-018 bảo mật đã chứng minh nhưng bố cục hai tab còn thiếu.
- Goods 544: 516 Đạt, 0 Thiếu giao diện, 28 Hoãn, 0 Kiểm tay; sáu tiêu chí giá đã có bằng chứng.
- Dashboard 58: 56 Đạt local, 0 Chưa đạt, 2 Hoãn (QR ting ting; AC-DASH-043).
- Settings: 6 Đạt phạm vi, 3 Chưa đạt toàn điều kiện, 1 Hoãn/Pending (bảng 170.7). Phần còn thiếu là UI/hợp đồng/bằng chứng riêng hoặc nghiệp vụ Pending, chưa xác nhận khách nghiệm thu. Không dùng kết quả trial để nói triển khai live.

## Full test trước push

Baseline main unit 152/152, cả hai CI main xanh. Tích hợp codegen tái sinh không đổi, lint/typecheck 3 workspace, unit 157/157, production build đạt; warning chunk >500k như trước. Booking e2e bằng đúng tests/fixtures/run-booking-e2e.mjs (DB schema/cổng guard) 7/7, 0 skip/flaky, exit0; không tính only mock UI. Full integration PostgreSQL test mới `pnpm test:integration --hookTimeout 90000 --maxWorkers 2`: 103 file pass, 1 skip; 505 pass, 2 skip theo điều kiện (Keycloak ORIGIN_FIXTURE_ADMIN và branding browserRequired), exit 0, 477,02 giây. Full UI lượt đầu 474 pass/1 fail: sales-lists.spec.ts:184 giả định dòng thêm sau nằm cuối giỏ, không đúng AC-INV2-26 mới. Sửa assertion theo đúng thứ tự M2 rồi M1 và note gắn ID M1, không đổi code nghiệp vụ. Chạy lại riêng 1/1 pass. **Full UI cuối `pnpm test:ui --workers=3`: 475/475 pass, không lọc, exit 0, 7,5 phút.** Cùng mã ứng dụng thử HTTPS đã đo; chỉ test assertion và tài liệu đổi sau trial.

Tất cả fixture dữ liệu tổng hợp, no production/Origin deploy. Người dùng review/sửa/merge.
