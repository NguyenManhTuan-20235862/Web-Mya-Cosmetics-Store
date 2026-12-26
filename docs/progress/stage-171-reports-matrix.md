# 171.7 — Đối chiếu 127 tiêu chí ba báo cáo

**Nền:** main `685e308` (PR #99 đã merge), kiểm local bằng dữ liệu mẫu. Không sửa công thức, quyền, query hay UI sản phẩm ở việc này. Nguồn ưu tiên [ADR 0006](../adr/0006-go-live-scope.md), [ADR 0017](../adr/0017-report-scope.md), DEC-153-002 và bằng chứng [154.5](stage-154-5-reconciliation.md). Ngày bán/ngày trả (giờ Việt Nam), hai cột đã thu/còn thu theo as-of, không thu COD giả, phí giao/phí hãng riêng. Không coi ba báo cáo đã nghiệm thu người dùng, không nghiệm thu máy in vật lý, dữ liệu lịch sử thật, production hay báo cáo ngoài scope.

| Báo cáo | Tổng AC | Đạt | Chưa đạt | Hoãn |
|---|---:|---:|---:|---:|
| Báo cáo Cuối ngày — BE-23, FE-20 | 41 | 30 | 11 | 0 |
| Báo cáo Bán hàng — BE-24, FE-21 | 43 | 20 | 12 | 11 |
| Báo cáo Hàng hóa — BE-26, FE-23 | 43 | 20 | 13 | 10 |
| **Tổng** | **127** | **70** | **36** | **21** |

**Cách đọc:** Đạt = ca tự động chứng minh phần nghiệp vụ còn hiệu lực theo ADR, không đồng nghĩa UAT. Chưa đạt = có thiếu thực tế hoặc chưa đủ bằng chứng cho từng điều kiện; không tự kết luận lỗi công thức. Hoãn = quyết định đã có ở ADR 0006/0017 (mối quan tâm hoặc cơ sở ngày bị loại). Nếu tiêu chí gốc gồm mode cả bật lẫn hoãn, ghi Hoãn và nêu phần đã hoạt động; không cộng thành Đạt. Mã chứng cứ ở mỗi dòng tra được tên test chính xác và file tại cuối trang, nhiều dòng dùng cùng một test chứ không nhân số test.

## Kết quả kiểm thử local

- 11 file Vitest: 53/53 pass (424,67 giây). `corepack pnpm exec vitest run tests/unit/report-contract.test.ts tests/unit/report-output.test.ts tests/unit/report-periods.test.ts tests/unit/report-snapshot.test.ts tests/unit/goods-sales-report.test.ts tests/integration/report-basis.test.ts tests/integration/report-common.test.ts tests/integration/sales-reports.test.ts tests/integration/goods-sales-report.test.ts tests/integration/report-reconciliation154.test.ts tests/integration/invoice-pos.test.ts --hookTimeout 120000 --testTimeout 90000 --maxWorkers 1`.
- Chạy chọn đúng hai ca COD/chuyển quỹ: `corepack pnpm exec vitest run tests/integration/delivery-workspace.test.ts tests/integration/cashbook-workspace.test.ts -t 'batches COD, records PT/PC|posts/replays an exact transfer' --hookTimeout 120000 --testTimeout 90000 --maxWorkers 1`: 2/2 pass, 35 ca khác chủ động không chọn (không cộng).
- `corepack pnpm exec vitest run tests/unit/goods-sales-report.test.ts --reporter verbose`: 3/3 pass, thêm U13, hai ca chạy lại không tính hai lần.
- Chromium với API thật + PostgreSQL riêng: runner `tests/fixtures/run-sales-return-e2e.mjs`, lượt đầu timeout chờ API khởi động. Dùng bản sao local của runner giữ nguyên seed/routes/assertions/config, chỉ kéo dài **chờ dịch vụ sẵn sàng** và hiện log để chẩn đoán trên máy đang chạy nhiều fixture; DB browser dựng mới; 7/7 pass trong một lượt (5 report, 2 trả hàng; 1,1 phút chạy test, không skip/flaky). Không thay timeout kiểm nghiệp vụ, không commit thay đổi runner. Ở E04 chỉ chặn một lượt response với 503 để mô phỏng lỗi; retry dùng API thật. E01 có dữ liệu ENGINE_SAMPLE công khai là mẫu; E02/E05 dùng các mode POSTED_TEST.
- `eslint` ba file test đã sửa và `git diff --check` exit 0. Full suite/CI do nhánh tích hợp chặng 171 chạy; đây không phải kết quả full/CI.
- I03 đối chiếu hai ngày: doanh thu theo ngày bán 77.000 −25.000 = 52.000; Dashboard thực thu hàng 43.000; Sổ quỹ 44.000 (phí giao thu 2.000 trừ phí hãng 1.000); lợi nhuận gộp 22.000, giá vốn ròng 30.000. Nợ thu và hoàn thực chi không cộng lần hai. I06 7 mode × 4 định dạng, so toàn bộ hàng 11 bảng nghiệp vụ không đổi; snapshot cũ bất biến khi phát sinh giao dịch mới, lần refresh tăng đúng 30.000/1 dòng. Ảnh/PDF tạo cục bộ không có dữ liệu thật.

## Báo cáo Cuối ngày — BE-23, FE-20

[Đặc tả AC/TC gốc](../../docs-spec/06-testing/bao-cao/report-daily-ac-tc.md).

| Mã | Kết quả | Test / quyết định | Điều đã chứng minh hoặc phần thiếu |
|---|---|---|---|
| AC-REPORT-001 | Đạt | E02 E05 I06 | Menu ba báo cáo thay cho bảy theo ADR 0006/0017; API từ chối các mode hoãn; không Kênh bán. |
| AC-REPORT-002 | Chưa đạt | — | Chưa có ca kiểm đường link tài chính cũ trong form thu/chi; không suy từ việc menu đã ẩn. |
| AC-REPORT-003 | Đạt | E01 E02 E04 | Viewer dọc, đổi ngang; số liệu không đổi. Dùng cùng Viewer thật. |
| AC-REPORT-004 | Đạt | I06 | Lập snapshot, bán thêm bằng API, snapshot cũ bất biến; refresh +30.000, +1 dòng. |
| AC-REPORT-005 | Đạt | E01 E04 U03 | Đi đầu/cuối/trang nhập; fixture hai trang 24 dòng, kiểm biên tương đương. |
| AC-REPORT-006 | Đạt | E04 I06 U03 | Trang 0/ngoài phạm vi bị giữ nguyên hoặc 422, không đọc sai trang. |
| AC-REPORT-007 | Đạt | E01 E04 | Tìm, zoom, fullscreen, hướng giấy; tổng 215.000 không đổi. |
| AC-REPORT-008 | Đạt | U09 E01 I06 | Mẫu 24 dòng qua hai trang; XLSX đủ dòng numeric, PDF/in cùng snapshot; cả 7 mode thật xuất 4 định dạng. |
| AC-REPORT-009 | Chưa đạt | E02 | Kỳ và thời điểm lập có; tên Mya Cosmetics hard-code, chưa kiểm tên hồ sơ cửa hàng tùy chỉnh. |
| AC-REPORT-010 | Đạt | E02 | Mở mặc định DAILY_SALES, đổi DAILY_GOODS/DAILY_CASH và thấy snapshot theo mode. |
| AC-REPORT-011 | Đạt | U01 U02 I04 | Kỳ Việt Nam qua 00:00, đầu năm, khoảng giờ độc quyền phút cuối. |
| AC-REPORT-012 | Đạt | U01 I04 | Giờ 23:59–24:00 đúng một hóa đơn; không giờ cả ngày. |
| AC-REPORT-013 | Chưa đạt | U01 I06 | API 422 khoảng/giờ sai; input ngày có min, nhưng sai cặp giờ còn gửi truy vấn. Chưa đạt phần FE không gửi. |
| AC-REPORT-014 | Chưa đạt | I01 U02 | API đúng ID hai khách cùng tên, nhãn phân biệt; UI dùng select, chưa có ô tìm theo mã/SĐT như đặc tả. |
| AC-REPORT-015 | Đạt | I01 | Seller inactive vẫn lọc theo snapshot, creator là ID khác; lọc sai creator ra 0. |
| AC-REPORT-016 | Chưa đạt | I01 I08 | POS/DELIVERY tách, COD gross không tự coi CASH. Chưa có ca tạo cả Bán nhanh và Bán thường qua giao diện rồi so lọc. |
| AC-REPORT-017 | Chưa đạt | I01 | OR seller/creator, AND khách/phương thức đúng ở API trước tổng; scopeOf/mode FE bỏ lọc ngoài phạm vi theo code, chưa ca đổi mode sau khi chọn nhiều lọc. |
| AC-REPORT-018 | Chưa đạt | I07 I08 | Cột tiền và quyền đúng; không VAT. Tổng ở header, chưa đủ cột tùy chọn/tổng cuối theo bố cục gốc. |
| AC-REPORT-019 | Đạt | I02 I03 | ADR 0017 ngày bán, một giá trị sale; tiền nhận và phân bổ thay đổi riêng, replay không đúp; số lượng theo chứng từ. |
| AC-REPORT-020 | Đạt | I03 I02 | Theo ADR 0017, kỳ thu nợ cũ không phát sinh lại doanh thu, tiền vào Sổ quỹ và số đã thu tới as-of. Không dùng basis thực thu. |
| AC-REPORT-021 | Đạt | I02 I03 | Cọc chưa phân bổ không doanh thu Dashboard; chuyển chứng từ ghi sale một lần, phần cọc không thu lại; cancellation hoàn phân bổ. |
| AC-REPORT-022 | Đạt | I03 I08 | Theo ADR 0017 hóa đơn COD vẫn có doanh thu ngày bán; trước thanh toán 0 thực thu, gross phí hàng/phí hãng tách PT/PC, tỷ lệ tích lũy. |
| AC-REPORT-023 | Đạt | I02 I03 | Cấn nợ 20.000, chưa chi hoàn: giảm nghĩa vụ, không giảm tiền thực thu; giá trị trả riêng. |
| AC-REPORT-024 | Đạt | I02 I04 | Hoàn 5.000/10.000 thực chi replay đúng một lần; ngày voucher khác ngày trả, không trừ doanh thu hai lần. |
| AC-REPORT-025 | Chưa đạt | I02 U09 | Nguồn giá lịch sử từ dòng hóa đơn, không lookup giá mới; chưa chạy ca đổi giá catalog rồi lập lại báo cáo. |
| AC-REPORT-026 | Đạt | I02 I09 | Hủy hóa đơn giao bằng API, replay; loại sale và giữ cọc đã hoàn phân bổ. Không tuyên bố lịch sử as-of mọi thao tác. |
| AC-REPORT-027 | Đạt | I02 I03 | Bán 2 trả 1; nhật ký tiền nhiều lần, SL ròng SKU vẫn 1. Không nhân theo khoản thu. |
| AC-REPORT-028 | Chưa đạt | I02 U11 | Cuối ngày quy số lượng về từng SKU, không có tổng chung; chưa chạy fixture Cuối ngày chai/hộp không tương thích (U11 kiểm báo cáo Hàng hóa riêng). |
| AC-REPORT-029 | Chưa đạt | I10 I03 | Chuyển 700 hai chân 0 vào tổng ngoài quỹ, đảo giữ đúng ngày; chưa fixture riêng góp vốn + sale cùng kỳ để kiểm không thành doanh thu. |
| AC-REPORT-030 | Đạt | I02 I10 | Phiếu thu/chi theo ledger có đảo, loại giá trị ròng phiếu hủy; kỳ khác giữ lịch sử, không xóa dòng gốc. |
| AC-REPORT-031 | Đạt | U03 U09 E01 | 24 dòng, trang 20/4, tổng 215.000 ở mọi page, XLSX đủ tập. Không dùng tổng page. |
| AC-REPORT-032 | Đạt | E05 I04 | Kỳ rỗng thật count 0, UI báo không dữ liệu. |
| AC-REPORT-033 | Đạt | E04 | 503 mô phỏng nguồn, lỗi hiện và không hiện số giả; retry thật đúng kỳ. |
| AC-REPORT-034 | Đạt | I07 | Staff chưa có report.daily.view -> 403 trực tiếp API. |
| AC-REPORT-035 | Đạt | I01 I07 U07 | Scope own/others và tiền null, không tổng/series, tìm tiền ẩn không match; thu hồi grant snapshot hết hiệu lực. |
| AC-REPORT-036 | Đạt | I07 | Grant xem không kéo theo xuất/in; 403 trực tiếp, cấp riêng và thu hồi có kiểm. |
| AC-REPORT-037 | Đạt | I07 I06 | Audit actor/mode/snapshot khi xuất; không tạo hồ sơ nguồn nghiệp vụ. |
| AC-REPORT-038 | Đạt | E04 | Chờ xuất, nút cùng nhóm bị khóa; lỗi rồi retry, một request mỗi lượt. |
| AC-REPORT-039 | Đạt | I06 U03 U09 | Snapshot cũ bất biến khi nguồn đổi, xuất lại được; refresh tạo tập mới, ID cũ mất; TTL có kiểm. |
| AC-REPORT-040 | Đạt | I06 | So toàn bộ hàng nguồn 11 bảng kho, nợ, hóa đơn, quỹ, đơn đặt/giao trước/sau 7 mode và 4 định dạng khớp. |
| AC-REPORT-041 | Chưa đạt | U05 I06 | N/A khác 0, contract loại filter/mode ngoài scope. VAT và hàng đổi không có đường thực; chưa có ca đầy đủ thiếu nguồn đơn vị/VAT ở Cuối ngày. |

## Báo cáo Bán hàng — BE-24, FE-21

[Đặc tả AC/TC gốc](../../docs-spec/06-testing/bao-cao/report-sales-ac-tc.md).

| Mã | Kết quả | Test / quyết định | Điều đã chứng minh hoặc phần thiếu |
|---|---|---|---|
| AC-RSALES-001 | Chưa đạt | E02 U02 | Sidebar thu/mở; 3 báo cáo, không kênh, nhưng mặc định Bảng/Hôm nay, không Chart/Tuần này. |
| AC-RSALES-002 | Đạt | I06 E05 | priceListId ngoài hợp đồng 422; FE không có lọc bảng giá. |
| AC-RSALES-003 | Hoãn | ADR 0017 · E02 I06 | Chỉ ba mode Thời gian/Lợi nhuận gộp/Trả hàng đã hoạt động; hai mode Giảm giá HĐ/Nhân viên hoãn. |
| AC-RSALES-004 | Đạt | E01 E05 | Biểu đồ không có nút xuất riêng. |
| AC-RSALES-005 | Đạt | E05 E01 U03 | Bảng/biểu đồ cùng snapshot, tổng/bộ lọc ngày không đổi. |
| AC-RSALES-006 | Chưa đạt | U02 | Preset thực là 7 ngày qua, không tuần lịch bắt đầu thứ Hai; test thời điểm 01/01 xác nhận rolling 7. |
| AC-RSALES-007 | Đạt | U02 E05 | Hôm nay/Hôm qua/7 ngày/Tháng này/Tháng trước theo Việt Nam; tùy chỉnh có kỳ rõ. |
| AC-RSALES-008 | Đạt | U01 I06 E05 | API validate sai khoảng; ngày đến có min và không gửi form không hợp lệ, không tự đảo. |
| AC-RSALES-009 | Chưa đạt | I01 I03 I11 | Chứng từ POS và DELIVERY tách đúng, nhưng chưa có cả Bán nhanh/Bán thường qua UI trong một fixture. |
| AC-RSALES-010 | Hoãn | ADR 0017 · I03 I06 | Basis thanh toán đủ điều kiện bị ẩn/422; cơ sở ngày bán và cột đã thu/còn thu as-of đã đối soát. |
| AC-RSALES-011 | Chưa đạt | U03 I03 E01 | Có giá trị âm từ trả hàng và signed chart. Chưa fixture đủ giá trị 13.189.300/2.235.000 cùng tooltip ngày 04/12. |
| AC-RSALES-012 | Đạt | U05 I11 | Aggregate rỗng là 0, source thiếu cost N/A, không 0 giả. |
| AC-RSALES-013 | Chưa đạt | U03 | Viewer chỉ theo ngày, chưa nhóm kỳ dài/ngắn; thứ tự mặc định ngày tăng, khác mới nhất trước. |
| AC-RSALES-014 | Đạt | U03 U09 E01 | Tổng toàn tập, không phụ thuộc page hoặc tìm. |
| AC-RSALES-015 | Chưa đạt | — | Các nhóm kỳ chưa có expand từng nhóm hoặc nhiều nhóm cùng mở; không hoãn nếu ADR không nói. |
| AC-RSALES-016 | Đạt | I05 I07 I06 | Admin-only theo ADR; Staff bị từ chối trực tiếp, owner snapshot khác 404; source ID thật trong dòng Admin. |
| AC-RSALES-017 | Đạt | I02 I03 | Replay phân bổ/thu COD không đúp và sale-date không nhân theo thanh toán. |
| AC-RSALES-018 | Hoãn | ADR 0017 · I03 | Không còn báo cáo basis thực thu để tính 200k vào seller A kỳ thu. Cột đã thu as-of từ hóa đơn gốc vẫn khớp; kỳ thu nợ không tạo sale. |
| AC-RSALES-019 | Đạt | I02 I03 | Cọc chưa là sale; chuyển hóa đơn ghi đúng nguồn, không thu cọc lại. |
| AC-RSALES-020 | Đạt | I03 I08 | Gross COD, phí giao và phí hãng riêng; trước thu 0 tiền hàng đã thu, sau thu tỷ lệ. Sale vẫn theo ngày hóa đơn. |
| AC-RSALES-021 | Chưa đạt | I11 I03 | Lợi nhuận gộp 22.000 trên doanh thu 52.000/vốn 30.000, không trừ PC. Chart hiện doanh thu thuần, không phải series lợi nhuận gộp. |
| AC-RSALES-022 | Đạt | I11 I03 | Chưa có xuất kho -> cost/profit N/A; khi có movement khớp dòng lịch sử, dùng đúng giá vốn; không ghép ngày thu với ngày xuất. |
| AC-RSALES-023 | Đạt | I11 | Thiếu movement điều kiện -> N/A row và tổng, có ghi chú, không 0. |
| AC-RSALES-024 | Chưa đạt | I11 | Trả hàng âm -> margin null, sale dương 80%. Chưa ca doanh thu 0 và sale lỗ dương doanh thu 100k/vốn 150k. |
| AC-RSALES-025 | Hoãn | ADR 0017 · I06 | Mối quan tâm Giảm giá HĐ hoãn, không API; phân bổ giảm giá trong sale hiện có không thay thế màn báo cáo. |
| AC-RSALES-026 | Hoãn | ADR 0017 · I06 | Tỷ lệ giảm giá thuộc mode hoãn. |
| AC-RSALES-027 | Hoãn | ADR 0017 · I06 | Phân biệt ưu đãi bảng giá với giảm giá trong báo cáo riêng thuộc Giảm giá HĐ hoãn; không thêm chỉ số. |
| AC-RSALES-028 | Chưa đạt | I11 I03 | Trả khách hiện riêng offset/refund/remaining và SQL không đọc trả NCC. Chưa fixture đồng thời phiếu trả NCC và trả khách cùng kỳ. |
| AC-RSALES-029 | Chưa đạt | I02 I03 | Có replay hoàn và nhiều giao dịch trả; chưa case hai phiếu cùng hóa đơn với phiếu bị hủy theo spec. |
| AC-RSALES-030 | Chưa đạt | I06 | Không mở hàng đổi, không suy số hoàn 720k. ADR 0006 hoãn ORD-RET-002 nhưng không ghi rõ nghiệp vụ hàng đổi, giữ gate; chưa fixture trả+đổi. |
| AC-RSALES-031 | Chưa đạt | E05 I11 | Chart trả hàng theo giá trị; không cộng lượng; chưa ca chai/hộp trả khác SKU trong báo cáo bán hàng. |
| AC-RSALES-032 | Hoãn | ADR 0017 · I11 | Mối quan tâm Nhân viên hoãn. Màn Trả hàng hiện có tên seller gốc, không nhóm theo receiver. |
| AC-RSALES-033 | Hoãn | ADR 0017 | Attribution Nhân viên trả không link gốc thuộc mode hoãn; không tạo attribution suy đoán. |
| AC-RSALES-034 | Hoãn | ADR 0017 | Nhóm Nhân viên, kể cả ID trùng tên/inactive, chưa có trong phạm vi. |
| AC-RSALES-035 | Hoãn | ADR 0017 | Đếm hóa đơn theo Nhân viên chưa bật; doanh thu sale-date hiện không nhân theo receipt. |
| AC-RSALES-036 | Hoãn | ADR 0017 | Sắp xếp/xếp hạng Nhân viên chưa bật, không suy payroll. |
| AC-RSALES-037 | Đạt | U09 E01 I06 | XLSX toàn tập numeric, PDF/in từ snapshot; không phụ thuộc mở detail. Không chứng nhận mẫu giấy vật lý. |
| AC-RSALES-038 | Đạt | I06 U04 U09 | Nguồn thay đổi snapshot giữ nguyên; TTL và quyền thay đổi phải refresh; không hồ sơ riêng. |
| AC-RSALES-039 | Đạt | I05 I11 U07 | ADR 0017 chỉ Admin toàn SALES; Staff không đọc/tạo/export/chart, không rò tiền/giá vốn. |
| AC-RSALES-040 | Đạt | I05 I06 I07 | Staff cấm toàn báo cáo Bán hàng theo ADR; Admin xuất đúng audit actor/id/mode; daily có xuất riêng. |
| AC-RSALES-041 | Đạt | E04 | Shared Viewer khóa export trong pending, lỗi nguồn/xuất báo rõ rồi retry thật. |
| AC-RSALES-042 | Đạt | E04 E05 U05 I11 | Empty/error/forbidden/N/A khác nhau; không số giả khi thiếu cost. |
| AC-RSALES-043 | Đạt | I06 | Nguồn 11 bảng trước sau các mode/định dạng không thay đổi, chỉ audit xuất. |

## Báo cáo Hàng hóa — BE-26, FE-23

[Đặc tả AC/TC gốc](../../docs-spec/06-testing/bao-cao/report-goods-ac-tc.md).

| Mã | Kết quả | Test / quyết định | Điều đã chứng minh hoặc phần thiếu |
|---|---|---|---|
| AC-RGOODS-001 | Chưa đạt | E02 E05 | Chọn Hàng hóa -> Bán hàng, SKU mặc định; Bảng/Hôm nay chứ không biểu đồ/Tuần này. |
| AC-RGOODS-002 | Hoãn | ADR 0017 · I06 E02 | Chỉ Bán hàng bật, 4 mode còn lại hoãn; không thêm kênh/chi nhánh/đối tác. |
| AC-RGOODS-003 | Chưa đạt | U02 | Ngày Việt Nam đúng; 7 ngày qua không phải thứ Hai–Chủ nhật. |
| AC-RGOODS-004 | Đạt | U01 I06 E05 | Khoảng sai không tự đảo, API 422, input ngày không hợp lệ không gửi. |
| AC-RGOODS-005 | Đạt | I09 | Tìm 'do' khớp Đỏ A/B qua tên có dấu, filter SKU/tên và category không nhân dòng. |
| AC-RGOODS-006 | Chưa đạt | I06 | Không có lọc loại hàng ngoài hợp đồng; chưa quyết định chính thức riêng cho loại hàng, chưa test trực tiếp trên FE. |
| AC-RGOODS-007 | Đạt | I09 | OR nhóm cha/con, AND tên, gộp chỉ 1 dòng; không nhân do tổ tiên. |
| AC-RGOODS-008 | Đạt | E05 | Giữ snapshot, kỳ/filter khi đổi Bảng/Top10; Hàng hóa chỉ một nội dung. |
| AC-RGOODS-009 | Đạt | I09 U11 | Hai SKU cùng Product ID gộp một, tiền 450k giữ nguyên. |
| AC-RGOODS-010 | Đạt | I09 U11 | Số lượng historical base: 2 đơn lẻ + 3 pack factor 5 =17. Không dùng giá/hệ số mới để nhân. |
| AC-RGOODS-011 | Đạt | U11 | Cái/ml không cộng hoặc xếp chéo; giữ Top riêng từng đơn vị. |
| AC-RGOODS-012 | Chưa đạt | E02 U11 | UI Một select SKU/PRODUCT/GROUP, không hai checkbox kết hợp; groupBy vẫn hoạt động, khác thiết kế chưa có quyết định hoãn. |
| AC-RGOODS-013 | Chưa đạt | I09 U11 | Category đơn trên Product, cha/con nhiều lựa chọn không đúp; có nhãn Chưa nhóm theo code, chưa fixture multi-category/chưa nhóm riêng. |
| AC-RGOODS-014 | Đạt | U07 U12 U13 E02 | Top tiền 10 giá trị giảm dần, Top số lượng độc lập tối đa 10 mỗi đơn vị. 25 mặt hàng thử. |
| AC-RGOODS-015 | Đạt | U13 | Fixture đúng 3 sản phẩm: cả Top tiền lẫn lượng chỉ 3 dòng, không pad, 100/100/−50 và 3/2/−5. |
| AC-RGOODS-016 | Chưa đạt | U13 | Tie và thứ tự ổn định theo mã/ID qua đảo input; chưa kiểm hover cùng tên/mã/đơn vị/giá trị cho cả hai Top. |
| AC-RGOODS-017 | Chưa đạt | U12 U13 | Giá trị âm −50 giữ trong Top tiền và tổng, shared chart có logic trục 0; chưa ca Chromium Top Hàng hóa với thanh âm và bảng đồng thời. |
| AC-RGOODS-018 | Chưa đạt | E02 E05 | Đổi Group và filter lập snapshot mới; Top10 vẽ lại, không xuất riêng. Chưa ca cả hai Top thay đổi khi đổi lọc/gộp. |
| AC-RGOODS-019 | Chưa đạt | E02 I09 U11 | Kỳ/ngày/chú thích phân bổ và đơn vị có; bố cục chung thêm thời điểm, không đúng 7 cột gốc. |
| AC-RGOODS-020 | Đạt | U12 U07 U08 U09 | 25+ SKU, tổng toàn tập, thứ tự doanh thu desc, pagination và Excel không giới hạn Top10. |
| AC-RGOODS-021 | Chưa đạt | E04 I05 | Viewer hướng/zoom/page và cấm Staff theo ADR; link hàng hóa từ dòng report chưa có, giữ Pending theo đặc tả. |
| AC-RGOODS-022 | Đạt | I03 | Ngày bán 77k, ngày sau trả -25k, thu nợ/COD không thêm doanh thu; goods tổng 52k. |
| AC-RGOODS-023 | Đạt | I09 I02 | Phiếu đặt/cọc chưa chuyển không tạo sale, hóa đơn delivery hủy bị loại; goods actual POS/return/delivery. |
| AC-RGOODS-024 | Đạt | I09 U11 | Dòng 200k/300k giảm 50k -> 180k/270k tổng450k; không giảm hai lần. |
| AC-RGOODS-025 | Chưa đạt | I09 I12 | Phân bổ tổng 26.999 qua ba lần trả chính xác; chưa chạy báo cáo Hàng hóa cho phần lẻ/mẫu số 0 của fixture đó. |
| AC-RGOODS-026 | Đạt | U11 I09 | Bán/trả/số lượng ròng và tiền trên fixture hợp lệ; không cần bịa dòng thiếu của ảnh gốc. Ví dụ 450k −90k =360k. |
| AC-RGOODS-027 | Đạt | I03 I09 I11 | Giá trị hàng trả và refund/offset khác nhau; phí giao loại khỏi sale. Không lấy tiền hoàn thay giá trị trả. |
| AC-RGOODS-028 | Chưa đạt | I06 | Hàng đổi không có thao tác, không suy dữ liệu; ADR 0006 không ghi riêng đổi hàng nên chưa tự chuyển Hoãn. |
| AC-RGOODS-029 | Hoãn | ADR 0017 · I06 | Mối quan tâm Hàng hóa/Lợi nhuận hoãn, không API; Bán hàng/Lợi nhuận gộp riêng đã có. |
| AC-RGOODS-030 | Hoãn | ADR 0017 | Giá vốn theo mối quan tâm Lợi nhuận của Hàng hóa chưa bật. |
| AC-RGOODS-031 | Hoãn | ADR 0017 | Lợi nhuận/tỷ suất của Hàng hóa chưa bật, không giả nguồn. |
| AC-RGOODS-032 | Hoãn | ADR 0017 · I06 | Giá trị kho/tồn as-of hoãn. |
| AC-RGOODS-033 | Hoãn | ADR 0017 | Giá trị kho hoãn; không suy tồn vật lý từ báo cáo bán hàng. |
| AC-RGOODS-034 | Hoãn | ADR 0017 · I06 | Xuất nhập tồn hoãn. |
| AC-RGOODS-035 | Hoãn | ADR 0017 | Báo cáo Xuất nhập tồn chưa bật, dù luồng ledger đã có test riêng. |
| AC-RGOODS-036 | Hoãn | ADR 0017 · I06 | Xuất nhập tồn chi tiết hoãn; không tạo route/filter ngoài phạm vi. |
| AC-RGOODS-037 | Hoãn | ADR 0017 | Tiêu chí đọc biến động trong Xuất nhập tồn hoãn. Không suy là đã nghiệm thu kho. |
| AC-RGOODS-038 | Đạt | U09 E01 I06 | XLSX/PDF/print toàn snapshot, ô numeric, không xuất riêng subset page. |
| AC-RGOODS-039 | Đạt | I05 I09 | ADR 0017 chỉ Admin, Staff 403 ngay cả có quyền daily.money/view.others; không rò cost/profit. |
| AC-RGOODS-040 | Đạt | E04 I06 | Audit export actual, UI pending không duplicate, fail/retry, N/A không giả 0. |
| AC-RGOODS-041 | Đạt | U05 U12 E04 E05 I05 | Empty/Error/Forbidden/N/A phân biệt; cost thuộc mode hoãn; source unknown giữ null/N/A. |
| AC-RGOODS-042 | Đạt | I06 | 7 mode và 4 định dạng thực giữ nguyên toàn bộ hàng nguồn stock/cash/debt/documents, audit ghi riêng. |
| AC-RGOODS-043 | Chưa đạt | — | Thiếu đủ 10 dòng nguồn ảnh 7; chỉ biết tổng 267 bán/47 trả/220 ròng, 10.954.300. Không bịa 3 dòng để đạt. |

## Từ điển test đã chạy (tên test nguyên văn)

`I` = integration HTTP/use case với PostgreSQL thật; `U` = unit; `E` = browser E2E. Mỗi mã ứng với một hoặc nhóm cụ thể các test có tên đầy đủ dưới đây.

| Mã | File | Tên test |
|---|---|---|
| I01 | [tests/integration/report-basis.test.ts](../../tests/integration/report-basis.test.ts) | filters Daily by exact customer and historical seller independently of creator, before totals and source links |
| I02 | [tests/integration/report-basis.test.ts](../../tests/integration/report-basis.test.ts) | separates immutable discounted transaction revenue, later cash receipt/allocation, and debt-offset/refund; counts verified delivery deposit application and prepayment, then reverses recognition on real cancellation; records a debt receipt reversal at reversal time, not by rewriting the original recognition; refuses a guessed net SKU split when an invoice-level debt offset precedes later collection |
| I03 | [tests/integration/report-reconciliation154.test.ts](../../tests/integration/report-reconciliation154.test.ts) | 154.5 reconciles sale-date reports against two days of actual receipts, COD and refunds |
| I04 | [tests/integration/invoice-pos.test.ts](../../tests/integration/invoice-pos.test.ts) | dates sales and actual refunds across Vietnam business days without moving the return day into cash |
| I05 | [tests/integration/report-common.test.ts](../../tests/integration/report-common.test.ts) | dispatches four admin modes, keeps immutable page and export, and denies Staff |
| I06 | [tests/integration/report-common.test.ts](../../tests/integration/report-common.test.ts) | 171.7: rejects deferred report modes and filters; all seven posted views and four outputs leave source records unchanged |
| I07 | [tests/integration/invoice-pos.test.ts](../../tests/integration/invoice-pos.test.ts) | protects report snapshot creation, scoped reads and audited XLSX export; applies daily report owner and field access to read, totals, export and revocation |
| I08 | [tests/integration/delivery-workspace.test.ts](../../tests/integration/delivery-workspace.test.ts) | batches COD, records PT/PC and keeps any unpaid balance, without posting twice |
| I09 | [tests/integration/goods-sales-report.test.ts](../../tests/integration/goods-sales-report.test.ts) | AC-RGOODS-007/009/010/024–027/039: actual discounted POS, return and delivery invoice sale date; ancestor category filter OR + literal name, Admin only |
| I10 | [tests/integration/cashbook-workspace.test.ts](../../tests/integration/cashbook-workspace.test.ts) | posts/replays an exact transfer and reverses both legs without duplicating money |
| I11 | [tests/integration/sales-reports.test.ts](../../tests/integration/sales-reports.test.ts) | sales-date modes reconcile allocated payment, historical gross profit, return value and missing delivery cost |
| I12 | [tests/integration/invoice-pos.test.ts](../../tests/integration/invoice-pos.test.ts) | persists exact line and document discounts; returns cumulative net without unlocking source prices |
| U01 | [tests/unit/report-contract.test.ts](../../tests/unit/report-contract.test.ts) | checks Vietnam midnight, inclusive days and exclusive minutes; denies Staff and uses a stable access signature |
| U02 | [tests/unit/report-periods.test.ts](../../tests/unit/report-periods.test.ts) | tính theo ngày Việt Nam, kể cả khi qua năm mới; lấy đủ tháng trước khi tháng đó ngắn hơn; chỉ gắn mã khi trùng tên |
| U03 | [tests/unit/report-snapshot.test.ts](../../tests/unit/report-snapshot.test.ts) | keeps totals and signed series the same across pages and find, and freezes source choice |
| U04 | [tests/unit/report-snapshot.test.ts](../../tests/unit/report-snapshot.test.ts) | blocks another owner, rejects changed grants and expires at TTL; evicts the oldest unpinned snapshot for the fifth owner, preserves exports and always rechecks ownership/TTL |
| U05 | [tests/unit/report-snapshot.test.ts](../../tests/unit/report-snapshot.test.ts) | keeps unavailable amounts distinct from zero and rejects an oversized snapshot |
| U07 | [tests/unit/report-snapshot.test.ts](../../tests/unit/report-snapshot.test.ts) | ranks the snapshot independent of find/page and strips hidden money from rows, statistics and chart |
| U08 | [tests/unit/report-snapshot.test.ts](../../tests/unit/report-snapshot.test.ts) | keeps grouped goods rows in net revenue order and never invents a daily series from the latest sale |
| U09 | [tests/unit/report-output.test.ts](../../tests/unit/report-output.test.ts) | exports the complete immutable snapshot, with literal formula-like text and numeric VND; keeps signed decimal CSV cells exact and protects formula-like text; exports negative historical cost as a number and preserves SKU as text; exports filter names and grouped goods in revenue order, never raw identifiers |
| U11 | [tests/unit/goods-sales-report.test.ts](../../tests/unit/goods-sales-report.test.ts) | AC-RGOODS-009/010/011/024–027: groups immutable historical quantity conversions, exact discount allocation and negative return values without mixing units |
| U12 | [tests/unit/goods-sales-report.test.ts](../../tests/unit/goods-sales-report.test.ts) | AC-RGOODS-014/015/016/017/020/041: independent top rankings, signed quantities, stable ties, complete unpaginated totals and unknown money |
| U13 | [tests/unit/goods-sales-report.test.ts](../../tests/unit/goods-sales-report.test.ts) | 171.7: three goods rows produce two independent unpadded signed rankings and stable ties |
| E01 | [tests/e2e/report-workspace.spec.ts](../../tests/e2e/report-workspace.spec.ts) | keeps preview, paging, chart, XLSX and print on the same report snapshot |
| E02 | [tests/e2e/report-workspace.spec.ts](../../tests/e2e/report-workspace.spec.ts) | opens daily posted reports and exports the selected mode |
| E03 | [tests/e2e/report-workspace.spec.ts](../../tests/e2e/report-workspace.spec.ts) | keeps long SKU filters inside the daily report on narrow screens |
| E04 | [tests/e2e/report-workspace.spec.ts](../../tests/e2e/report-workspace.spec.ts) | 171.7: report navigation, zoom, transient failure and export retry preserve the current snapshot |
| E05 | [tests/e2e/report-workspace.spec.ts](../../tests/e2e/report-workspace.spec.ts) | 171.7: only agreed report modes and filters, empty range, validation and chart share one live snapshot |

## Phần còn thiếu cần chủ dự án quyết định

- Ưu tiên sai khác UX: mặc định Bảng/Hôm nay và 7 ngày qua thay Chart/Tuần này ở hai báo cáo riêng; nhóm theo kỳ/expand, chart lợi nhuận gộp, bố cục nhóm hàng và cột; chọn khách tìm theo SĐT/mã, không gửi sai cặp giờ, header tên hồ sơ cửa hàng.
- Các dòng chỉ thiếu kịch bản cụ thể (hai POS mode, sale lịch sử sau đổi giá, phí/phiếu trả NCC cùng kỳ, dữ liệu ảnh 7 đủ nguồn, các source gates) giữ Chưa đạt. Không bịa dữ liệu còn thiếu của ảnh hoặc tự chuyển Hoãn. Các quyết định nghiệp vụ thuộc phạm vi cũ giữ nguyên.
- Không thay đối soát tiền và không mở bốn báo cáo hoãn. Đề nghị kiểm ba mode Cuối ngày, ba mode Bán hàng và Bán hàng-Hàng hóa với khách ở bản thử theo ADR; bàn giao riêng các tiêu chí chưa đạt ở trên, máy in vật lý và đối soát dữ liệu thật còn chờ.
