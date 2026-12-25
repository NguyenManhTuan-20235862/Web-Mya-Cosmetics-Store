# Bàn giao chặng 169 — 26/12/2026

**Phạm vi:** Store, `feature/stage-169-sales-complete`, main nền `df631def77f5ee6b42c3e8e507f730a53ce38330` sau PR #93–95. Commit đầu tiên **784b39a** chỉ sửa PRD-AC-23, PRD-AC-25 và AC-CASH-003 thành Đạt theo PR #94 và tên test chính xác; tổng hàng hóa 505/11/28, sales 228/127/29. Không sửa Origin, Schedule, không deploy/merge, không dùng dữ liệu thật. Không đổi công thức tiền, nợ, tồn, giá vốn hoặc quyền Admin hiện có.

## Từng việc theo plan

| Mục | Kết quả / giới hạn |
|---|---|
| 169.1 | Mở Đặt hàng tháng này theo created_at (ngày lập/đặt hiện có, chưa có ngày đặt độc lập AC-BOOK-08), 20 dòng mới trước; Vận đơn ngày tạo tháng này, 8 cột mặc định, giữ cấu hình đã lưu, liên kết id/q/state/from/to không ép tháng; Sổ quỹ quỹ tiền mặt đang dùng, tháng này, POSTED, trạng thái list/export dùng cùng predicate; 4 KPI không đổi khi đổi trạng thái. Xóa bộ lọc xem tất cả. `stage-169-list-defaults.spec.ts` 3 widths, `stage-168-shipment-ledger.spec.ts` 6/6 mở chứng từ tháng cũ, 13/13 PG fixture nhóm booking/sales-list-preferences/cashbook; 22 UI hồi quy các màn liên quan. |
| 169.2 | `PosPriceComparison.tsx`: hiển thị bảng giá cũ/mới, giá trị dòng/tổng, Hủy giữ nguyên, áp đúng SKU × đơn vị (đủ các trang), chặn thiếu giá, giữ giảm % và cảnh báo bỏ giảm tiền vượt, giữ hàng/khách/người bán/ghi chú/số tiền khách đưa nhưng hủy consent. Đổi kho giữ hành vi cũ. GET/checkout strict-list opt-in để không phá contract fallback cũ khi chọn bảng giá trước khi có hàng; giá changed/missing trên cart đã switch từ chối 409. Test `pos-consent.spec.ts` ca 169.2 và `invoice-pos.test.ts` 169.2 exact server total once. |
| 169.3 | Ghi chú hóa đơn chung mỗi giỏ, max 500, dùng `sales_document_metadata` trong cùng transaction cho POS/delivery. Idempotency cùng nội dung trả cũ, khác note 409; 501 ký tự 422. Popup tồn hiện onHand, khách đặt theo quyền (null→Chưa có dữ liệu), có thể bán=onHand theo đơn vị cơ bản, không trừ booked, đóng giữ giỏ. Bán nhanh/thường giữ state. PG `invoice-pos.test.ts` 24/24 cùng 169.2/3; `pos-163.test.ts` kiểm scoped open demand, 1/1 trường hợp tập trung. UI ca 169.3 cùng 169.2/consent kiểm 390/768/1440. |
| 169.4 | Đúng ID khách/hàng/hóa đơn/vận đơn, link chỉ khi quyền/scope phù hợp, SKU inactive redaction; giao và lịch sử collapsible chỉ đọc, mã/ngày/người tạo vận đơn readonly, không sửa snapshot tài chính. PG `stage-168-shipment-ledger.test.ts` 2/2; `stage-169-document-links.spec.ts` 4/4 + 5 regression. Kiện hàng/actor đầy đủ lịch sử across màn vẫn thuộc phần Pending/gap gốc, không tự mở. |
| 169.5 | F3/F4 vào ô tìm có quyền đang hiện trong form lập, không reset khách; WorkSearch giữ nháp chưa gửi khi đóng/toggle/Escape/bấm ngoài trên booking/customer/receiving/return/stocktake; không gửi nháp khi tìm nhanh. `stage-169-booking-shortcuts.spec.ts` 3/3 + 28 regression (31/31). AC-BOOK-32 phím tắt đạt, bảng giá phiếu đặt vẫn Hoãn DEC-169-001. |
| 169.6 | POST read-only preview `/purchase-return-sources/{id}/preview`, server dùng kernel `returnLineValue`, không ghi draft/tồn/nợ/quỹ/audit/job. UI theo qty, hide giá stale/pending/error, nút lưu/hoàn thành vẫn theo nguồn. `stage-166-purchase.test.ts` “169.6 RET-AC15 unsaved return quote preserves cumulative rounding and performs no writes”: 33.333+33.334+33.333=100.000đ, bằng preview/completion; Staff không quyền tiền 403, scope 404, invalid qty/duplicates rejected; PG 18/18; `purchase-returns.spec.ts` 7/7 (mới 390/768/1440), 15/15 targeted incl inactive labels. |
| 169.7 | Đối chiếu toàn bộ 127 mã còn Chưa đạt sau commit đầu. [Báo cáo từng mã](stage-169-audit-evidence.md). Browser audit thực trên phiên ghép cuối: 29 nhóm, 28 Pass và 1 Confirmed gap, 0 Blocked; 29 mã Đạt toàn điều kiện, một số probe chỉ một phần không nâng. Source/test audit bổ sung các mã có bằng chứng trước. Ma trận sales **281 Đạt, 66 Chưa đạt, 37 Hoãn** (53 tăng Đạt, 8 chuyển Hoãn DEC-169-001); ma trận 544 hàng hóa **507 Đạt, 9 Thiếu giao diện, 28 Hoãn, 0 Kiểm tay**, gồm AC-PRICE-20/RET-AC15. Không tự nhận hoàn tất các tiêu chí lớn còn thiếu. |
| 169.8 | Trial production-build HTTPS/Keycloak, 3 tài khoản mẫu và 15 thao tác liên tục **15/15**, 4 PDF A4 thật; xem bằng chứng dưới. Đo tải 30.000 chứng từ bổ sung và 200 trả nhập thật; 16/16 đường đo p95 dưới 500 ms (30 mẫu/đường, lớn nhất 426,07 ms). Full integration/UI bắt buộc trước push. |

Không thêm migration. Các API mới/đổi đã đồng bộ OpenAPI và codegen. Không tự thay đổi công thức tài chính, thẩm quyền COD/hoàn/hủy/quỹ Admin, không suy từ test mẫu thành nghiệm thu shop.

## Trial 169.8 — một lượt liền 15/15 trên bản ghép

Từ checkout tích hợp 169.1–6: `setup-stage164-trial.mjs prepare/build/start` tạo project Docker loopback HTTPS, API/worker/web production-build, PostgreSQL, RustFS, Keycloak thực; fixture 40 SKU / 10 khách / 3 NCC. `tests/fixtures/run-stage169-browser.mjs test-results/stage169-trial-final.json` chạy thao tác qua browser, chỉ đọc SQL đối soát, không bypass API ghi. Lượt đầu 12/15 do locator heading code+status cũ và chọn bảng giá theo label, không phải lỗi tiền/tồn; reset đúng fixture mẫu, sửa locator, lượt cuối 15/15 exit 0. Không nối các lượt.

| Việc | Chứng cứ lượt cuối |
|---|---|
| 01 Staff bán quầy | HD000015, tồn -1, tiền +100.000đ |
| 02 Staff thêm khách nhanh | Một khách, cảnh báo trùng, chọn lại, giỏ vẫn 1 |
| 03 Staff lập/mở phiếu đặt | DH000004, kho/quỹ không đổi |
| 04 Staff giao nhận | VD000013, bốn trạng thái, tồn -1 đúng lúc lấy |
| 05 Admin COD | Gộp 120.000, phí 5.000, thực vào quỹ 115.000đ |
| 06 Staff nhận trả | TH000004, tồn +1, không hoàn tiền/cash, Staff không nút hoàn |
| 07 Admin hoàn | TH000004 hoàn 100.000đ, còn phải hoàn 0 |
| 08 Admin thu nợ | Thu 20.000đ; nợ POS 70.000→50.000 |
| 09 Nhập hàng | 2 × 50.000đ chưa trả NCC, tồn +2/nợ NCC +100.000 |
| 10 Kiểm kho | KK000002, tồn +1, quỹ không đổi |
| 11 Chốt quỹ | 0 +970.000 -215.000 =755.000 |
| 12 Báo cáo | Sales ngày bán 1.000.000→1.100.000, goods 19 dòng, cash755.000, dashboard net130.000→250.000 |
| 13 Đổi bảng giá | Hủy giữ giỏ 100.000, xác nhận giá 120.000, ghi hóa đơn thực, tiền +120.000/tồn -1 |
| 14 Trả nhập | Thành tiền dự kiến 50.000 khớp lúc hoàn thành; tồn -1, nợ NCC −50.000, quỹ không đổi |
| 15 Kiểm kho theo nhóm | KK000003 lọc Chăm sóc da mẫu, số thực tế đúng tồn, cân bằng không ghi chênh |

| Đối soát mẫu | Trước | Sau |
|---|---:|---:|
| Tổng tồn = tổng biến động | 3.497 | 3.497 |
| Số SKU lệch ledger | 0 | 0 |
| Quỹ tổng | 620.000 | 875.000 |
| Quỹ tiền mặt | 520.000 | 760.000 |
| Ngân hàng mẫu | 100.000 | 115.000 |
| Nợ POS khách | 70.000 | 50.000 |
| Nợ NCC | 175.250.000 | 175.300.000 |
| Khách/phiếu đặt/vận đơn/phiếu trả giao/phiếu kiểm | 10 / 3 / 12 / 2 / 1 | 11 / 4 / 13 / 3 / 3 |

Cuối lượt: doanh thu ngày bán 1.220.000đ (+220.000), net dashboard 370.000đ (+240.000), báo cáo Thu chi 875.000đ khớp tổng quỹ. Tồn lệch 0, quỹ lệch 0; delta nợ POS -20.000 và nợ NCC +50.000 đúng thao tác, không phải số dư mở thật. PDF có header %PDF: POS_INVOICE 26.567 bytes, SHIPMENT 27.696, DELIVERY_INVOICE 28.008, DELIVERY_SALES_RETURN 26.599. Chưa in máy thật hoặc Cancel native print dialog.

## 169.7 còn mở, đề nghị nghiệm thu

53/127 dòng tăng Đạt, 8 Hoãn (DEC-169-001), 66 dòng còn thiếu đã ghi cụ thể: POS 13, danh sách hóa đơn 6, Vận đơn 5, Quản lý giao hàng 14, Trả hàng bán 10, khách 9, đặt hàng 6, Sổ quỹ 1, hệ thống 2. Đã kiểm lại 25 phiếu mỗi nhóm bằng real browser, API và PG, selection qua trang/export, snapshot địa chỉ cũ, empty/error và quyền xem-only; bất biến stock=ledger150, cash250.000, voucher/POS/return/delivery 25 mỗi nhóm.

Nhóm còn thiếu lớn: lọc giới tính/khu vực khách (UI/schema chưa có), ngày đặt riêng và tab/lịch sử cọc đầy đủ; advanced vận đơn/tổng quan ngày nhanh, cảnh báo và lịch sử actor/from; một số bố cục POS, loại trả/chi tiết trả, native print-cancel/Lưu & In. Không tự mở những nghiệp vụ chưa có quy tắc chỉ vì có nút. AC-CASH-040, AC-INV-008, AC-INV2-05/20/23, AC-BOOK-31/32/44 Hoãn đúng DEC-169-001. Chủ dự án nghiệm thu từng BE/FE theo phần chứng minh, không nghiệm thu toàn phần khi còn 66 dòng; ưu tiên review quyền/tiền/tồn đã thực kiểm. Nhà cung cấp/nhập/kiểm kho theo 168; RET-AC15 đóng bởi preview server 169.6.

## Benchmark 30.000 chứng từ

`tests/performance/stage169.mts`, `stage169-drafts.sql`: guarded `mya_stage164_169_test`, tái dùng fixture 164 (10.000 SKU, 5.000 khách, 40.000 invoice) và bổ sung đúng 15.000 booking DRAFT + 15.000 receipt DRAFT, 500 NCC mẫu. Tạo 100 phiếu nhập workspace thật và 2 lần trả qua API thật trên mỗi nguồn, 200 THN. Không retroactive sửa các receipt lịch sử; chúng không đủ điều kiện trả. Tổng 17.000 booking, 10.000 shipment, 15.200 PN, 200 THN đã ghi, 100 PN có 2 mã trả, 501 NCC, 50.101 phiếu quỹ. Tồn=ledger162.000, lệch per-SKU 0, cash470m, nợ NCC0, nợ POS20m, trả nhập200.000. Đo API app.inject có warmup, 30 mẫu/case trên cùng payload hash; không đổi threshold 500ms. Lượt đo chính thức trên máy yên tải đạt **16/16**, exit 0, 480 mẫu, 100% HTTP 200 và hash không đổi trong từng case; stock/ledger/cash/nợ trước-sau không đổi. Smoke một mẫu không tính vào p95.


| Nhóm | p95 (ms) |
|---|---|
| Đặt hàng | đầu 28,24; sâu 43,61; tháng 25,98 |
| Vận đơn | đầu 23,79; sâu 37,58; tháng 12,36 |
| Sổ quỹ | đầu 52,31; sâu 51,52; tháng POSTED 52,11 |
| NCC | đầu 9,46; sâu 8,77; tài chính 19,22 |
| Nhập hàng | đầu 24,72; sâu 426,07; đã nhập có nhiều mã trả 30,28; lọc hàng 101,86 |

Cả 5 nhóm đạt mốc p95 dưới 500 ms trong fixture này; không suy rộng sang VPS/production.

## Kiểm tra tổng hợp trước push

Codegen khớp sau tích hợp, lint/typecheck 3 workspace, unit 150/150 và build đạt; cảnh báo chunk >500k còn như trước. Full integration trên PostgreSQL mới (`--hookTimeout 90000 --maxWorkers 2`): 101/102 file pass, 492 pass, 2 skip có điều kiện (token Keycloak thật cần ORIGIN_FIXTURE_ADMIN; branding cần browserRequired), exit 0. Lượt đầu dừng vì chạy cùng build/đo hiệu năng và hook setup quá tải; không dùng làm bằng chứng. Full UI lượt đầu 436 pass/3 fail do fixture booking còn route cũ không nhận query tháng; đã sửa matcher. Lượt thứ hai 438 pass/1 fail do assertion mới về tiền chờ 1000 nhưng UI định dạng 1.000; sửa đúng định dạng, vẫn assert giá trị payload 1000 và khách/giảm giá/note. Ca đó chạy riêng pass. **Lượt full UI cuối (`--workers=3`): 439/439 pass, exit 0, 7,1 phút**, không lọc test. Các fixture thật là dữ liệu tổng hợp, không UAT khách/máy in/staging hoặc Go. Người dùng review, sửa, merge.

## Sau review PR #96

- Ghép `main` có PR #97: ma trận hàng hóa 510 Đạt, 6 Thiếu giao diện, 28 Hoãn (các số 507/9 ở trên là trước khi ghép).
- Giỏ vừa đổi bảng giá chặn hàng thiếu giá riêng; khi giỏ trống (bán xong hoặc bỏ hết dòng) trở lại quy tắc giá chung.
- Sổ quỹ: phiếu đảo xếp vào Đã hủy cùng phiếu gốc, nhãn **Phiếu đảo**; không đổi bốn ô tổng.
- Tìm mã phiếu không thấy thì nêu đang tìm trong quỹ, kỳ, trạng thái nào và có nút tìm trong tất cả phiếu.
