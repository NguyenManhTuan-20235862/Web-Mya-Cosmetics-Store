# 166.4 — Bằng chứng dùng thử HTTPS qua trình duyệt

Mã chạy: a39bc3d (Store sau các sửa nghiệp vụ 166.1–166.2). Dựng mới project thử từ `setup-stage164-trial.mjs` trên loopback; API, worker và web production-build thật, Keycloak thực với Admin, Staff quầy, Staff giao nhận; dữ liệu mẫu 40 SKU, 10 khách và 3 NCC. Không gọi API thay thao tác UI: Chrome/Playwright bấm nút, nhập, xác nhận và mở liên kết thật. Chỉ đọc PostgreSQL để đối chiếu số đã ghi; phản hồi mạng của chính thao tác trình duyệt được dùng kiểm tra báo cáo/PDF. Không dùng dữ liệu thật, không deploy, không coi là UAT khách.

## 12 việc dùng thử

| Việc | Kết quả | Bằng chứng quan sát và đối chiếu |
|---|---|---|
| 01 Bán tại quầy (Staff) | Đạt | HD000015: một hộp, tiền thu 100.000đ, tồn −1. |
| 02 Thêm khách nhanh (Staff) | Đạt | Tạo 1 khách, cảnh báo số trùng và chọn lại hồ sơ; giỏ vẫn 1 hộp. |
| 03 Lập và mở phiếu đặt (Staff) | Đạt | DH000004: lưu tạm rồi mở; kho/quỹ không đổi. |
| 04 Giao hàng (Staff giao nhận) | Đạt | VD000013: tạo, lấy hàng, đã lấy, đang giao, giao thành công; tồn chỉ giảm một lần khi lấy. |
| 05 Xác nhận COD (Admin) | Đạt | VD000013: COD gộp 120.000đ; phí hãng 5.000đ, thực nhận 115.000đ. |
| 06 Nhận hàng trả (Staff giao nhận) | Đạt | TH000004: tồn +1, quỹ không đổi; Staff không có nút hoàn tiền. |
| 07 Hoàn tiền (Admin) | Đạt | TH000004: Admin hoàn 100.000đ đúng nguồn/quỹ; còn phải hoàn 0. |
| 08 Thu nợ (Admin) | Đạt | Thu 20.000đ Quỹ mẫu, nợ POS 70.000→50.000đ, quỹ tăng đúng 20.000đ. |
| 09 Nhập hàng (Admin) | Đạt | Nhập 2 hộp × 50.000đ chưa trả; tồn +2, nợ NCC +100.000đ. |
| 10 Kiểm kho (Admin) | Đạt | KK000002: cân bằng thực tế hơn tồn 1; tồn +1, quỹ không đổi. |
| 11 Chốt quỹ (Admin) | Đạt | Đầu 0 + thu 970.000 − chi 215.000 = cuối 755.000đ. |
| 12 Xem báo cáo (Admin) | Đạt | Bán hàng theo ngày ghi nhận 1.000.000→1.100.000đ; Tổng quan sau thu nợ 230.000→250.000đ; Hàng hóa 19 dòng; Thu chi 755.000đ. |

Lượt đầu 10/12 đạt: việc 08 vướng cách chọn trường Quỹ trong runner; lượt thử chọn lại đã tới hộp xác nhận ghi công nợ nhưng Chromium mặc định tự hủy hộp thoại, nên ledger không đổi. Lượt cuối bấm chọn quỹ và đồng ý hộp xác nhận, thu đúng một lần; báo cáo/quỹ kiểm lại trên cùng project. Không sửa UI để làm test đạt; hướng dẫn thêm bước xác nhận và phân biệt hai cơ sở doanh thu. 12/12 đạt qua các lượt trên cùng dữ liệu mẫu; không phải một lượt liền mạch không vướng.

## PDF thật khi đăng nhập Staff

| Chứng từ | Dạng | Kết quả | Kích thước bytes |
|---|---|---|---:|
| Hóa đơn quầy | A4 | Bấm liên kết, HTTP/PDF hợp lệ, mở/tải thành công | 25338 |
| Vận đơn | A4 | Bấm liên kết, HTTP/PDF hợp lệ, mở/tải thành công | 26980 |
| Hóa đơn giao | A4 | Bấm liên kết, HTTP/PDF hợp lệ, mở/tải thành công | 26937 |
| Phiếu trả giao | A4 | Bấm liên kết, HTTP/PDF hợp lệ, mở/tải thành công | 25222 |

Admin cũng mở PDF A4 kiểm kho KK000002, 23.599 bytes. Chưa in máy thật.

## Đối chiếu đầu/cuối

| Khoản | Trước | Sau tất cả thao tác | Chênh lệch |
|---|---:|---:|---:|
| Tổng tồn | 3.497 | 3.499 | +2 |
| Tổng biến động | 3.497 | 3.499 | +2 |
| SKU lệch thẻ kho | 0 | 0 | +0 |
| Tổng quỹ | 620.000 | 755.000 | +135.000 |
| Nợ POS khách | 70.000 | 50.000 | -20.000 |
| Nợ NCC | 175.250.000 | 175.350.000 | +100.000 |
| Khách mẫu | 10 | 11 | +1 |
| Phiếu đặt | 3 | 4 | +1 |
| Vận đơn | 12 | 13 | +1 |
| Phiếu trả giao | 2 | 3 | +1 |
| Phiếu kiểm (gồm nháp thử) | 1 | 4 | +3 |

Quỹ mẫu 520.000→640.000đ; ngân hàng mẫu 100.000→115.000đ, tổng 755.000đ. Chỉ phát sinh số ghi sổ từ các bước chính; mọi thao tác kiểm tay sau đó giữ tồn, quỹ và nợ. Có thêm một phiếu kiểm tạm và một phiếu hủy thử, không ghi kho. Cấp quyền thử thẻ kho cho Staff rồi thu hồi; SKU thử ngừng bán được khôi phục trạng thái; thứ tự nhóm được khôi phục.

## Kiểm tay theo ma trận

83 dòng AC/TC/EC + HH42 + TC-SGO-X10 = 85 mã đã thử bằng các nhóm thao tác; **67 đạt đủ, 18 còn phần chưa kiểm** (fixture chưa đủ trang/hóa đơn thanh toán, trường hợp đồng thời, hoặc phạm vi quyền chưa dựng). Không coi partial là Đạt. Hai lượt thêm sửa cách tìm trường/điều hướng PDF trong runner; các tình huống thử lại vẫn trên cùng dữ liệu mẫu. Các dòng còn mở giữ Kiểm tay, cụ thể dưới đây.

| AC/TC/EC | Kết quả cuối | Quan sát thực tế |
|---|---|---|
| PRD-AC-02 / PRD-TC-02 | Đạt | 10/20/50/100, trang cuối giữ tổng 39 SKU; bung nhóm cuối thấy TRIAL-021 và 023. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| PRD-AC-18 / PRD-TC-18 | Đạt | Cảnh báo thiếu ĐVT; Hộp ×4, gợi ý 1.000.000, sửa 950.000; hủy nháp không ghi. (`stage166-goods-retry.mjs`, `runGoodsRetry`) |
| PRD-AC-22 / PRD-TC-22 | Đạt | Hai bảng phụ mẫu; 0 khác ô trống, Bỏ qua và mở lại không lưu giá riêng; giá chung không đổi. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| AC-PRICE-06 / TC-PRICE-06 | Đạt | 4 nguồn; giảm10% từ100.000 → preview90.000, bỏ qua giữ100.000; không sửa giá chung/sổ. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| AC-SGO-021 | Đạt | Đơn vị Hộp hiển thị 40 SKU và tác vụ; tổng SKU fixture dùng Hộp trùng danh sách tất cả trạng thái. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| AC-SGO-054 | Đạt | Mya mẫu A có 14 SKU; lọc danh sách tất cả trạng thái cùng số. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| AC-SGO-062 | Đạt | Kệ mẫu hiện tên/SL/thao tác; gán TRIAL-003 đếm1 và lọc đúng, bỏ gán đếm0. (`stage166-goods-manual.mjs`, `runGoodsManual`) |
| HH42 | Đạt | Staff thật: cấp riêng Xem thẻ kho, SKU 039 rỗng, SKU 001 nhập hàng không link chứng từ/giá vốn; Enter/Escape ở 390px, focus trở lại, hủy xuất 0 download; thu hồi quyền và xác nhận không mở Thẻ kho. (`stage166-goods-retry.mjs`, `runGoodsRetry`) |
| TC-SGO-X10 | Đạt | Đổi thứ tự 2 nhóm gốc, child không đổi cha ở Hàng hóa/Kiểm kho/Báo cáo; khôi phục thứ tự và xóa child mẫu. (`stage166-goods-retry.mjs`, `runGoodsRetry`) |
| SUP-AC08 / TC08, SUP-AC11 / TC11 | Kiểm tay — còn phần chưa kiểm | Đã mở A/B chỉ một inline, điều hướng bàn phím qua 3 tab và viewport nhỏ, ngắt request lịch sử vẫn giữ danh sách và Thử lại; chưa lỗi riêng cả 3 tab/focus đóng toàn bộ. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| SUP-AC09 / TC09 | Đạt | Lịch sử mở PN000004 và THN000001 đúng mã; link hóa đơn focus Tên công ty. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| SUP-AC17 / TC17 | Đạt | 4 lỗi đúng trường kèm focus Điện thoại; tên không mất. Sửa và lưu NCC mẫu mã thuế 12/CCCD 34, hồ sơ hiển thị đúng mã ngắn. (`stage166-purchase-retry.mjs`, `runPurchaseRetry`) |
| SUP-AC12 / TC12 | Kiểm tay — còn phần chưa kiểm | Giữ request q=A chậm rồi đổi B, nút Xuất disabled lúc chờ, selection bị xóa và chỉ B hiện; chưa thử xuất file thực khi bản ghi bị sửa đồng thời. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| SUP-AC21 / TC21 | Kiểm tay — còn phần chưa kiểm | 390px lỗi gửi thật (abort trước server), giữ tên, retry cùng requestId/payload chỉ một NCC; chưa mô phỏng mất phản hồi sau commit (test integration replay đã có). (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| SUP-AC34 / TC34 | Đạt | Nhóm A/B tạo qua UI; lọc A có NCC rồi không còn sau chuyển B; B đúng 1 NCC; lịch sử PN/THN không đổi; khôi phục nhóm cũ, đối chiếu sổ không đổi. (`stage166-purchase-retry.mjs`, `runPurchaseRetry`) |
| AC-IMP2-01 / TC-IMP2-01, AC-IMP2-04 / TC-IMP2-04 | Đạt | Form mới không cấp mã/chi nhánh/mã đặt/số hóa đơn; base thêm lặp qty 2 giữ giá 12.345, lốc là dòng riêng, bỏ nháp không thay tồn/nợ/quỹ. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP2-05 / TC-IMP2-05 | Kiểm tay — còn phần chưa kiểm | Tạo hàng mẫu từ trong draft giữ dòng cũ và thêm hàng mới; tổng tồn không đổi, chưa mở riêng thẻ tồn hàng mới để xác nhận đúng 0. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| SUP-AC19 / TC19, AC-IMP2-02 / TC-IMP2-02 | Đạt | Báo trùng NCC, sau đó tạo/chọn NCC mẫu mới, giữ 2 dòng, qty3 và giá 8.000; bỏ phiếu chưa lưu, không ghi tiền/tồn. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP2-24 / TC-IMP2-24 | Đạt | Rời dirty chọn ở lại, lỗi gửi browser giữ qty3, kiểm tra lại cùng requestId/payload tạo một phiếu tạm; hủy tạm không ghi tiền/tồn. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP2-26 / TC-IMP2-26 | Đạt | XLSX thực trùng dòng báo lỗi/không áp; file hợp lệ gặp dòng draft Bỏ qua giữ qty2, Ghi đè qty4/giá56789/ghi chú; bỏ draft, không post. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-01 / TC-IMP-01, AC-IMP-03 / TC-IMP-03 | Kiểm tay — còn phần chưa kiểm | Kiểm default20, 10/50/100, không trùng mã trong trang, giữ selection khi đổi cỡ và reset khi tìm, kết quả rỗng. Fixture ít phiếu nên chưa chuyển trang và tie. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-04 / TC-IMP-04 | Đạt | Mở A rồi B chỉ B, chọn bỏ chọn sao/checkbox A không tự đổi chi tiết; phục hồi sao. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-10 / TC-IMP-10 | Đạt | Hai trường ghi chú còn đúng sau tìm và mở nâng cao lần nữa. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-26 / TC-IMP-26 | Kiểm tay — còn phần chưa kiểm | Giữ request chi tiết cũ rồi đổi tìm/mở PN mới, release cũ không đè detail mới, chỉ một inline. Chưa bấm xuất khi lỗi mạng. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-14 / TC-IMP-14 | Kiểm tay — còn phần chưa kiểm | Admin bấm link NCC mở profile ID, SKU mở inspect ID; Staff quầy không có màn phiếu nhập. Chưa thử Staff có purchase.view nhưng thiếu quyền đích và SKU inactive. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IMP-21 / TC-IMP-21 | Kiểm tay — còn phần chưa kiểm | Sao chép PN đã nhập mẫu giữ NCC/dòng, giá và tiền trả trống/0, bỏ bản nháp chưa lưu. Nguồn mẫu trả 0 nên chưa kiểm nguồn đã thanh toán. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| RET-AC01 / RET-TC01, RET-AC02 / RET-TC02 | Kiểm tay — còn phần chưa kiểm | Default20, đổi 10/50/100, giữ checkbox và reset tìm, rỗng đúng. Fixture không đủ hai trang; sao riêng đã có integration. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| RET-AC03 / RET-TC03 | Kiểm tay — còn phần chưa kiểm | Đã mở inline, bỏ hết cột chặn Lưu và khôi phục mặc định. Fixture chỉ 1 phiếu trả đã ghi nên chưa chuyển A/B. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| RET-AC06 / RET-TC06, RET-AC08 / RET-TC08 | Kiểm tay — còn phần chưa kiểm | Tìm mã đúng/mã không có, mở inline và empty đúng. Chưa kết hợp đủ 6 tìm nâng cao và simulate lỗi mạng. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| RET-AC12 / RET-TC12, RET-AC31 / RET-TC31 | Đạt | Nguồn PN000004: tìm ngoài nguồn rỗng, thêm cùng dòng tăng 2, từ chối rời giữ note/qty, abort POST trước server báo giữ nháp, retry đúng payload/requestId, lưu đúng ghi chú và hủy nháp; không ghi tiền/tồn/nợ. (`stage166-purchase-retry.mjs`, `runPurchaseRetry`) |
| RET-AC27 / RET-TC27 | Kiểm tay — còn phần chưa kiểm | Copy phiếu trả đã ghi, số lượng vượt không bị tự cắt, hệ thống chặn lưu, bỏ bản sao; không phát sinh hoàn tiền/stock. Chưa kiểm trường hợp copy sau một lần trả thêm thực tế vì không được tự ghi tiền/tồn trong manual. (`stage166-purchase-manual.mjs`, `runPurchaseManual`) |
| AC-IC-001, AC-IC-002 | Đạt | Link Hàng hóa đi thẳng /products; Kiểm kho mở trực tiếp; không có hai menu xuất dùng nội bộ/xuất hủy. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-011, AC-IC-039, TC-IC-014 | Đạt | Hai phiếu có chi tiết lần lượt; phiếu trước đóng. Có người/ngày tạo và người/ngày cân bằng không rỗng. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-038, TC-IC-007 | Đạt | Chọn lần lượt 10/20/50/100, mỗi lần số phiếu không vượt cỡ trang và tổng không đổi. Đã về 20. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-030 | Đạt | Mở danh sách trên 1440/820/390 px; phần tử html không tràn ngang, bảng còn dùng được. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-019 | Đạt | Bỏ tick SL thực tế, Lưu cột, reload vẫn ẩn; khôi phục tùy chọn ban đầu. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-033, AC-IC-080 | Đạt | Checkbox cả trang, bỏ chọn, chọn 1 phiếu; chọn phạm vi rồi CSV qua UI. Tệp tải thật chỉ có mã KK000002. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-063, TC-IC-011, EC-IC-023, EC-IC-037, EC-IC-002, EC-IC-014 | Đạt | Từ khóa không có phiếu trả empty, xóa lựa chọn, xuất lọc trống hiện lỗi, không có dữ liệu cũ. (`stage166-stock-manual.mjs`, `runStockManual`) |
| EC-IC-001, AC-IC-065, TC-IC-012, EC-IC-016 | Đạt | Phiếu KK000003 đang mở; lọc từ 01/01/2099 → empty và chi tiết đóng. Xóa bộ lọc khôi phục ngày trống, tất cả trạng thái, tìm kiếm trống, trang 1 và phiếu ban đầu. (`stage166-stock-retry.mjs`, `runStockRetry`) |
| AC-ICC-001, TC-ICC-001 | Đạt | Chọn TRIAL-001 hai lần: số thực tế null, đúng một dòng và ô Thực tế được focus. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-ICC-011, TC-ICC-012 | Đạt | Bấm Về danh sách, hộp xác nhận xuất hiện, chọn ở lại giữ số đếm và ghi chú. (`stage166-stock-manual.mjs`, `runStockManual`) |
| TC-ICC-020 | Đạt | Tải workbook sai tiêu đề cột thực tế; UI báo sai mẫu và giữ số cũ 1. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-ICC-020, TC-ICC-023 | Đạt | Hộp ghi đè báo 1 dòng, từ chối giữ số 1, đồng ý cập nhật số 2 trên duy nhất một dòng; chưa lưu. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-013, AC-IC-014 | Đạt | Lưu duy nhất 1 nháp mẫu KK000003 (không cân bằng). Tìm mã TRIAL-003 và tên không dấu son moi chỉ hiện đúng dòng, tổng không đổi, xóa tìm hiện đủ 2. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-IC-035, TC-IC-003, EC-IC-004, EC-IC-019 | Đạt | Tạo/hủy duy nhất nháp mẫu KK000004 không đổi tồn/quỹ/nợ. Lọc Phiếu tạm chỉ hiện DRAFT; chọn Tất cả trạng thái khôi phục đúng 4 mã gồm DRAFT, BALANCED, CANCELLED. (`stage166-stock-retry.mjs`, `runStockRetry`) |
| AC-IC-023, AC-IC-069, TC-IC-022 | Đạt | Sao chép KK000002: có dòng, số đếm/ghi chú trống, thoát không tạo bản ghi. (`stage166-stock-manual.mjs`, `runStockManual`) |
| AC-ICC-012, TC-ICC-013 | Đạt | Tìm/chọn TRIAL-001 đã ngừng, tồn hiện tại 95, thực tế trống. Nhãn Ngừng kinh doanh: tìm kiếm true; dòng true. Thoát không lưu. Đã khôi phục SKU kinh doanh; đối soát tồn/tiền/nợ/số phiếu không đổi. (`stage166-stock-inactive-manual.mjs`, `runStockInactiveManual`) |
| AC-IC-071, TC-IC-024, EC-IC-024, EC-IC-041 | Đạt | Sao chép KK000002 giữ TRIAL-001 đã ngừng, tồn hiện tại 95, số thực tế và ghi chú trống; có nhãn Ngừng kinh doanh. Không lưu phiếu. Đã khôi phục SKU kinh doanh; đối soát tồn/tiền/nợ/số phiếu không đổi. (`stage166-stock-inactive-manual.mjs`, `runStockInactiveManual`) |
| AC-IC-024, AC-IC-057 | Đạt | Mở PDF A4 bằng link thật của phiếu KK000002; đọc 23599 bytes PDF hợp lệ từ phản hồi hoặc tải browser. Chưa dùng máy in vật lý. (`stage166-stock-retry.mjs`, `runStockRetry`) |
| AC-IC-040, TC-IC-015 | Kiểm tay — còn phần chưa kiểm | Admin mở từ phiếu sang đúng Hàng hóa TRIAL-001; Staff thử không có quyền vào Kiểm kho, chưa kiểm trực tiếp trường hợp có stocktake.view nhưng thiếu product.view. (`stage166-stock-manual.mjs`, `runStockManual`) |

Chưa kiểm đủ không đồng nghĩa có lỗi tiền/kho. Các thiếu giao diện và đề nghị hoãn đã phân loại riêng tại [ma trận 150](stage-150-acceptance-matrix.md); không đổi quyết định cũ hoặc Schedule. Máy in thật, dữ liệu thật, UAT và deploy ngoài phạm vi.
