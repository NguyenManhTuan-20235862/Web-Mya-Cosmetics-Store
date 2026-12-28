# 171.7 / 172 / 177.7 — Đối chiếu 127 tiêu chí ba báo cáo

**Nền 171.7:** main `685e308` (PR #99 đã merge), kiểm local bằng dữ liệu mẫu. **Cập nhật chặng 172:** main `0394225` (PR #100 đã merge, CI xanh); 12 Hoãn theo DEC-172-001, 24 Đạt thêm, 0 Chưa đạt. Không sửa công thức hay quyền; chỉ nhãn biểu đồ, tên cửa hàng và kiểm khoảng ngày/giờ. Nguồn ưu tiên [ADR 0006](../adr/0006-go-live-scope.md), [ADR 0017](../adr/0017-report-scope.md), DEC-153-002 và bằng chứng [154.5](stage-154-5-reconciliation.md). Ngày bán/ngày trả (giờ Việt Nam), hai cột đã thu/còn thu theo as-of, không thu COD giả, phí giao/phí hãng riêng. **Cập nhật 177.7:** rà soát bằng chứng PR 106/108/110 sau merge 3fd99c2, không tự nghiệm thu. Không coi ba báo cáo đã nghiệm thu người dùng, không nghiệm thu máy in vật lý, dữ liệu lịch sử thật, production hay báo cáo ngoài scope.

| Báo cáo | Tổng AC | Đạt | Chưa đạt | Hoãn |
|---|---:|---:|---:|---:|
| Báo cáo Cuối ngày — BE-23, FE-20 | 41 | 40 | 0 | 1 |
| Báo cáo Bán hàng — BE-24, FE-21 | 43 | 35 | 1 | 7 |
| Báo cáo Hàng hóa — BE-26, FE-23 | 43 | 38 | 0 | 5 |
| **Tổng** | **127** | **113** | **1** | **13** |

**Cách đọc:** Đạt = ca tự động chứng minh phần nghiệp vụ còn hiệu lực theo ADR, không đồng nghĩa UAT. Chưa đạt = có thiếu thực tế hoặc chưa đủ bằng chứng cho từng điều kiện; không tự kết luận lỗi công thức. Hoãn = quyết định đã có ở ADR 0006/0017 hoặc DEC-172-001 (mối quan tâm hoặc cơ sở ngày bị loại). Nếu tiêu chí gốc gồm mode cả bật lẫn hoãn, ghi Hoãn và nêu phần đã hoạt động; không cộng thành Đạt. Mã chứng cứ ở mỗi dòng tra được tên test chính xác và file tại cuối trang, nhiều dòng dùng cùng một test chứ không nhân số test.

## Kết quả kiểm thử local 171.7 (lịch sử)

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
| AC-REPORT-001 | Đạt | E173 E175 UI175 · ADR 0017 DEC-173-001/175-001 | Bảy nhóm báo cáo đã mở với Admin, sáu mode 175; Staff chỉ Cuối ngày, không kênh/tài chính/chi nhánh ngoài scope. |
| AC-REPORT-002 | Đạt | I172-G1 UI172-G1 | Phiếu thu 100k, chi 25k thật, báo cáo thu chi 75k; form thu/chi không có link tài chính cũ. |
| AC-REPORT-003 | Đạt | E01 E02 E04 | Viewer dọc, đổi ngang; số liệu không đổi. Dùng cùng Viewer thật. |
| AC-REPORT-004 | Đạt | I06 | Lập snapshot, bán thêm bằng API, snapshot cũ bất biến; refresh +30.000, +1 dòng. |
| AC-REPORT-005 | Đạt | E01 E04 U03 | Đi đầu/cuối/trang nhập; fixture hai trang 24 dòng, kiểm biên tương đương. |
| AC-REPORT-006 | Đạt | E04 I06 U03 | Trang 0/ngoài phạm vi bị giữ nguyên hoặc 422, không đọc sai trang. |
| AC-REPORT-007 | Đạt | E01 E04 | Tìm, zoom, fullscreen, hướng giấy; tổng 215.000 không đổi. |
| AC-REPORT-008 | Đạt | U09 E01 I06 | Mẫu 24 dòng qua hai trang; XLSX đủ dòng numeric, PDF/in cùng snapshot; cả 7 mode thật xuất 4 định dạng. |
| AC-REPORT-009 | Đạt | I172-H U172-H E172-H1 | Store name từ hồ sơ khi tạo snapshot, tên cũ bất biến đến refresh; màn, CSV/XLSX, PDF/in đúng tên tiếng Việt và ký tự đặc biệt, không lộ hồ sơ Admin cho Staff. |
| AC-REPORT-010 | Đạt | E02 | Mở mặc định DAILY_SALES, đổi DAILY_GOODS/DAILY_CASH và thấy snapshot theo mode. |
| AC-REPORT-011 | Đạt | U01 U02 I04 | Kỳ Việt Nam qua 00:00, đầu năm, khoảng giờ độc quyền phút cuối. |
| AC-REPORT-012 | Đạt | U01 I04 | Giờ 23:59–24:00 đúng một hóa đơn; không giờ cả ngày. |
| AC-REPORT-013 | Đạt | E172-H2 UI172-H3 U01 I06 | Ngày đảo/thiếu/>31 ngày, giờ đảo/bằng/thiếu/sai định dạng, giờ với nhiều ngày: lỗi tại form, không POST kể cả đổi mode/kỳ; 09:00–24:00 hợp lệ gửi đúng một POST. Lọc sai thì mở bảng lọc và ẩn số liệu, nút xuất của lần trước. |
| AC-REPORT-014 | Đạt | E172-F I172-L | Hai khách trùng tên hiện kèm mã khách trong ô chọn và file xuất, chọn đúng ID và dòng chứng từ, không gộp. Ô chọn chưa có tìm theo SĐT. |
| AC-REPORT-015 | Đạt | I01 | Seller inactive vẫn lọc theo snapshot, creator là ID khác; lọc sai creator ra 0. |
| AC-REPORT-016 | Đạt | E172-F | Bán nhanh + thường mỗi 30k tại quầy; delivery 33k gồm 3k phí, COD chưa thu. POS 60k, DELIVERY 30k, CASH không gồm COD, ledger không đổi khi lập báo cáo. |
| AC-REPORT-017 | Đạt | E172-F | Seller A 60k, A OR B 90k, AND khách A 60k hoặc khách B 30k; chuyển mode bỏ khóa lọc không hỗ trợ. |
| AC-REPORT-018 | Hoãn | DEC-172-001 · I07 I08 | Giữ bố cục cột chung và tổng đầu trang; không VAT. |
| AC-REPORT-019 | Đạt | I02 I03 | ADR 0017 ngày bán, một giá trị sale; tiền nhận và phân bổ thay đổi riêng, replay không đúp; số lượng theo chứng từ. |
| AC-REPORT-020 | Đạt | I03 I02 | Theo ADR 0017, kỳ thu nợ cũ không phát sinh lại doanh thu, tiền vào Sổ quỹ và số đã thu tới as-of. Không dùng basis thực thu. |
| AC-REPORT-021 | Đạt | I02 I03 | Cọc chưa phân bổ không doanh thu Dashboard; chuyển chứng từ ghi sale một lần, phần cọc không thu lại; cancellation hoàn phân bổ. |
| AC-REPORT-022 | Đạt | I03 I08 | Theo ADR 0017 hóa đơn COD vẫn có doanh thu ngày bán; trước thanh toán 0 thực thu, gross phí hàng/phí hãng tách PT/PC, tỷ lệ tích lũy. |
| AC-REPORT-023 | Đạt | I02 I03 | Cấn nợ 20.000, chưa chi hoàn: giảm nghĩa vụ, không giảm tiền thực thu; giá trị trả riêng. |
| AC-REPORT-024 | Đạt | I02 I04 | Hoàn 5.000/10.000 thực chi replay đúng một lần; ngày voucher khác ngày trả, không trừ doanh thu hai lần. |
| AC-REPORT-025 | Đạt | I172-M1 | Hóa đơn giá 100k, giá catalog đổi 120k qua API; báo cáo lịch sử vẫn 100k. |
| AC-REPORT-026 | Đạt | I02 I09 | Hủy hóa đơn giao bằng API, replay; loại sale và giữ cọc đã hoàn phân bổ. Không tuyên bố lịch sử as-of mọi thao tác. |
| AC-REPORT-027 | Đạt | I02 I03 | Bán 2 trả 1; nhật ký tiền nhiều lần, SL ròng SKU vẫn 1. Không nhân theo khoản thu. |
| AC-REPORT-028 | Đạt | I172-M1 | Hàng Chai/Hộp khác SKU; tổng tiền đúng, không cộng số lượng khác đơn vị. |
| AC-REPORT-029 | Đạt | I172-M1 | Góp vốn 2 triệu và chuyển quỹ 500k thật không thành doanh thu. |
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
| AC-REPORT-041 | Đạt | I172-G2 I172-G4 UI172-G2 | VAT và bộ lọc hàng đổi/type/unit báo cáo ngoài scope bị 422; không suy diễn từ giao dịch độc lập. DEC-174-001 mở API đổi thật có hợp đồng, không phải mở bộ lọc ngoài scope; xem [174](stage-174-handoff.md). thiếu unit không được post; pending delivery 39k có giá vốn null/N/A. Không giả nguồn. |

## Báo cáo Bán hàng — BE-24, FE-21

[Đặc tả AC/TC gốc](../../docs-spec/06-testing/bao-cao/report-sales-ac-tc.md).

| Mã | Kết quả | Test / quyết định | Điều đã chứng minh hoặc phần thiếu |
|---|---|---|---|
| AC-RSALES-001 | Hoãn | DEC-172-001 · E02 U02 | Giữ Bảng/Hôm nay; xem lại sau dùng thử. |
| AC-RSALES-002 | Đạt | I06 E05 | priceListId ngoài hợp đồng 422; FE không có lọc bảng giá. |
| AC-RSALES-003 | Đạt | E02 E175 S175-D · DEC-175-001 | Đủ năm mối quan tâm; API/UI thực kiểm Giảm giá HĐ và Nhân viên, ba mode cũ giữ nguyên. Thiếu nguồn N/A, không giả số. |
| AC-RSALES-004 | Đạt | E01 E05 | Biểu đồ không có nút xuất riêng. |
| AC-RSALES-005 | Đạt | E05 E01 U03 | Bảng/biểu đồ cùng snapshot, tổng/bộ lọc ngày không đổi. |
| AC-RSALES-006 | Hoãn | DEC-172-001 · U02 | Giữ 7 ngày qua, không tuần lịch thứ Hai. |
| AC-RSALES-007 | Đạt | U02 E05 | Hôm nay/Hôm qua/7 ngày/Tháng này/Tháng trước theo Việt Nam; tùy chỉnh có kỳ rõ. |
| AC-RSALES-008 | Đạt | U01 I06 E05 | API validate sai khoảng; ngày đến có min và không gửi form không hợp lệ, không tự đảo. |
| AC-RSALES-009 | Đạt | E172-F | Thực tế UI hai chế độ tại quầy và giao COD; SALES_TIME POS 60k, delivery 30k, tổng hàng 90k. |
| AC-RSALES-010 | Hoãn | ADR 0017 · I03 I06 | Basis thanh toán đủ điều kiện bị ẩn/422; cơ sở ngày bán và cột đã thu/còn thu as-of đã đối soát. |
| AC-RSALES-011 | Đạt | I172-M2 UI172-M1 | 13.189.300 − 2.235.000 = 10.954.300, ngày 04/12 −2.235.000; Chromium 1440/768/390 thanh âm bên trái trục 0 ngang hiện hành và tooltip đúng. |
| AC-RSALES-012 | Đạt | U05 I11 | Aggregate rỗng là 0, source thiếu cost N/A, không 0 giả. |
| AC-RSALES-013 | Hoãn | DEC-172-001 · U03 | Giữ xem theo ngày, không nhóm kỳ. |
| AC-RSALES-014 | Đạt | U03 U09 E01 | Tổng toàn tập, không phụ thuộc page hoặc tìm. |
| AC-RSALES-015 | Hoãn | DEC-172-001 | Giữ xem theo ngày, không expand nhóm kỳ. |
| AC-RSALES-016 | Đạt | I05 I07 I06 | Admin-only theo ADR; Staff bị từ chối trực tiếp, owner snapshot khác 404; source ID thật trong dòng Admin. |
| AC-RSALES-017 | Đạt | I02 I03 | Replay phân bổ/thu COD không đúp và sale-date không nhân theo thanh toán. |
| AC-RSALES-018 | Hoãn | ADR 0017 · I03 | Không còn báo cáo basis thực thu để tính 200k vào seller A kỳ thu. Cột đã thu as-of từ hóa đơn gốc vẫn khớp; kỳ thu nợ không tạo sale. |
| AC-RSALES-019 | Đạt | I02 I03 | Cọc chưa là sale; chuyển hóa đơn ghi đúng nguồn, không thu cọc lại. |
| AC-RSALES-020 | Đạt | I03 I08 | Gross COD, phí giao và phí hãng riêng; trước thu 0 tiền hàng đã thu, sau thu tỷ lệ. Sale vẫn theo ngày hóa đơn. |
| AC-RSALES-021 | Hoãn | DEC-172-001 · I11 I03 · UI172-01 | Giữ biểu đồ doanh thu thuần (không phải lợi nhuận), bảng lợi nhuận vẫn đúng; nhãn biểu đồ nêu rõ. |
| AC-RSALES-022 | Đạt | I11 I03 | Chưa có xuất kho -> cost/profit N/A; khi có movement khớp dòng lịch sử, dùng đúng giá vốn; không ghép ngày thu với ngày xuất. |
| AC-RSALES-023 | Đạt | I11 | Thiếu movement điều kiện -> N/A row và tổng, có ghi chú, không 0. |
| AC-RSALES-024 | Đạt | I172-M3 UI172-M4 | Doanh thu 0/âm tỷ suất N/A; bán 100k giá vốn 150k lỗ −50k, hiển thị đúng. |
| AC-RSALES-025 | Đạt | S175-D E175 | 5m trước giảm, 200k dòng +300k toàn phiếu =500k, ròng4,5m, tỷ lệ10%; không trừ phần phân bổ lần hai; hóa đơn hủy không tính, phiếu trả không tạo giảm giá lần nữa. |
| AC-RSALES-026 | Đạt | S175-D | Hàng giá0, trước giảm0, tổng giảm0, tỷ lệ null/N/A; không chia 0. |
| AC-RSALES-027 | Đạt | S175-D | Bảng giá 80k so giá chung100k, giảm dòng/toàn phiếu/tổng giảm đều0, không suy giảm 20k; báo cáo lấy giá snapshot đã chọn. |
| AC-RSALES-028 | Đạt | I172-M1 | Trả NCC 37k không lẫn trả khách 260k; thực hoàn 100k, còn 160k, giảm nợ 0 tách riêng. Chi tiết phí trả còn Pending SCR-REPORT-002:73, không suy diễn phí = 0. |
| AC-RSALES-029 | Đạt | I172-R1 UI172-R2 | Hai phiếu trả cùng hóa đơn, 9.000 +17.999 =26.999, replay mỗi khoản hoàn đúng một lần, POST cancel/DELETE 404 và UI không có đường hủy theo DEC-CXL-001. |
| AC-RSALES-030 | Đạt | I172-G2 X174 E174 | Phiếu trả759k và bán39k độc lập không suy ra PC720k. Đổi thật theo DEC-174-001 ghi rõ liên kết và PC thực720k; không sinh PT/PC cho phần bù. Không bật payload cũ/Pending. |
| AC-RSALES-031 | Đạt | I172-M1 UI172-M3 | Chai và Hộp không cộng chung lượng; biểu đồ trả theo tiền VND. |
| AC-RSALES-032 | Đạt | I173-S X175 | Người nhận trả Admin không thay seller gốc A; A bán10k/trả10k net0, B bán10k net10k; alias Nhân viên thuộc Bán hàng chung nguồn 173. |
| AC-RSALES-033 | Đạt | X175 DEC-174-003 | Trả nhanh không hóa đơn gốc: khách lẻ, người bán Chưa xác định, không tự gán Admin người nhận trả. Tổng nhóm bằng giá trị trả nhanh. |
| AC-RSALES-034 | Đạt | I177-A S175-D I173-S I171-S | Hai seller cùng tên vẫn hai ID riêng (alias khớp EMPLOYEE_SALES); test đổi mã/tên, nghỉ việc và lọc ID cũ/mới giữ chứng từ và báo cáo. |
| AC-RSALES-035 | Chưa đạt | I03 I02 X175 | Doanh thu không nhân theo khoản thu; mode Nhân viên chưa có chỉ số số hóa đơn unique riêng nên không tự ghi Đạt phần đếm. |
| AC-RSALES-036 | Đạt | I177-A S175-D I173-S | Hai NV trùng tên theo ID; người bán gốc A +2.000.000, B đã nghỉ −1.000.000; xếp hạng/Top10 cùng thứ tự, bộ lọc vẫn thấy B. |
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
| AC-RGOODS-001 | Hoãn | DEC-172-001 · E02 E05 | Giữ Bảng/Hôm nay; xem lại sau dùng thử. |
| AC-RGOODS-002 | Đạt | E05 E175 UI175 DEC-175-001 | Đủ 5 mode Hàng hóa, Admin, không thêm kênh/chi nhánh; E175 chọn Lợi nhuận, Giá trị kho, Xuất nhập tồn tổng/chi tiết bằng UI thật. |
| AC-RGOODS-003 | Hoãn | DEC-172-001 · U02 | Giữ 7 ngày qua, không tuần lịch thứ Hai. |
| AC-RGOODS-004 | Đạt | U01 I06 E05 | Khoảng sai không tự đảo, API 422, input ngày không hợp lệ không gửi. |
| AC-RGOODS-005 | Đạt | I09 | Tìm 'do' khớp Đỏ A/B qua tên có dấu, filter SKU/tên và category không nhân dòng. |
| AC-RGOODS-006 | Đạt | I172-G2 UI172-G2 | Không có lọc loại hàng, API từ chối 422, không mở Pending. |
| AC-RGOODS-007 | Đạt | I09 | OR nhóm cha/con, AND tên, gộp chỉ 1 dòng; không nhân do tổ tiên. |
| AC-RGOODS-008 | Đạt | E05 E175 | Đổi Lợi nhuận → Giá trị kho → tổng/chi tiết vẫn giữ SKU; khi đổi mode incompatible filter gộp được loại theo hợp đồng. |
| AC-RGOODS-009 | Đạt | I09 U11 | Hai SKU cùng Product ID gộp một, tiền 450k giữ nguyên. |
| AC-RGOODS-010 | Đạt | I09 U11 | Số lượng historical base: 2 đơn lẻ + 3 pack factor 5 =17. Không dùng giá/hệ số mới để nhân. |
| AC-RGOODS-011 | Đạt | U11 | Cái/ml không cộng hoặc xếp chéo; giữ Top riêng từng đơn vị. |
| AC-RGOODS-012 | Hoãn | DEC-172-001 · E02 U11 | Giữ một select SKU/PRODUCT/GROUP. |
| AC-RGOODS-013 | Đạt | I172-R3 | Hai nhóm cha/con chọn chồng lặp tổng50k không nhân; Chưa nhóm 30k, toàn bộ 80k; API đa nhóm 422 giữ gate. |
| AC-RGOODS-014 | Đạt | U07 U12 U13 E02 | Top tiền 10 giá trị giảm dần, Top số lượng độc lập tối đa 10 mỗi đơn vị. 25 mặt hàng thử. |
| AC-RGOODS-015 | Đạt | U13 | Fixture đúng 3 sản phẩm: cả Top tiền lẫn lượng chỉ 3 dòng, không pad, 100/100/−50 và 3/2/−5. |
| AC-RGOODS-016 | Đạt | I172-R3 UI172-R1 | Hai giá trị bằng nhau giữ thứ tự ổn định qua refresh. Hover Top tiền hiện đúng tên/mã/đơn vị/giá trị. Top số lượng là danh sách chữ, luôn hiện sẵn tên/mã/số lượng/đơn vị nên không cần hover. |
| AC-RGOODS-017 | Đạt | I172-M2 UI172-M2 | Hàng trả nhiều hơn bán trong kỳ, số lượng/tiền âm trong bảng và Top, trục 0 đúng, không cắt giá trị âm. |
| AC-RGOODS-018 | Đạt | I172-R3 UI172-R1 | Đổi lọc/gộp cả hai Top cùng cập nhật, không nút xuất riêng. |
| AC-RGOODS-019 | Hoãn | DEC-172-001 · E02 I09 U11 | Giữ bố cục cột chung và tổng đầu trang. |
| AC-RGOODS-020 | Đạt | U12 U07 U08 U09 | 25+ SKU, tổng toàn tập, thứ tự doanh thu desc, pagination và Excel không giới hạn Top10. |
| AC-RGOODS-021 | Đạt | I172-G3 UI172-G3 E175 I175-K4 | Link bán hàng chưa bật không bypass; Detail kho có link phiếu nhập đúng ID và Admin-only; Staff API cấm, foreign snapshot404. |
| AC-RGOODS-022 | Đạt | I03 | Ngày bán 77k, ngày sau trả -25k, thu nợ/COD không thêm doanh thu; goods tổng 52k. |
| AC-RGOODS-023 | Đạt | I09 I02 | Phiếu đặt/cọc chưa chuyển không tạo sale, hóa đơn delivery hủy bị loại; goods actual POS/return/delivery. |
| AC-RGOODS-024 | Đạt | I09 U11 | Dòng 200k/300k giảm 50k -> 180k/270k tổng450k; không giảm hai lần. |
| AC-RGOODS-025 | Đạt | I172-R1 I172-R2 | Giá trị phân bổ 26.999 chia 9.000/17.999, replay exact, báo cáo net 0; SKU giá 0 bán/trả không chia 0 hay tạo refund. |
| AC-RGOODS-026 | Đạt | U11 I09 | Bán/trả/số lượng ròng và tiền trên fixture hợp lệ; không cần bịa dòng thiếu của ảnh gốc. Ví dụ 450k −90k =360k. |
| AC-RGOODS-027 | Đạt | I03 I09 I11 | Giá trị hàng trả và refund/offset khác nhau; phí giao loại khỏi sale. Không lấy tiền hoàn thay giá trị trả. |
| AC-RGOODS-028 | Đạt | X175 X174 E174 | Đổi hàng là hai chứng từ, không nhân tiền bù; tổng doanh thu 13 mode khớp, hàng hỏng không cộng tồn/đảo cost. |
| AC-RGOODS-029 | Đạt | I177-A S175-P E175 | 1.000.000 doanh thu, giá vốn 650.000, lợi nhuận 350.000, tỷ suất 35,00%; Top10 lợi nhuận đúng số, giá trị lịch sử. |
| AC-RGOODS-030 | Đạt | S175-P X175 | Sau bán và trả, nhập mới thay WAC, báo cáo vẫn cost ròng2k từ nguồn lịch sử; lọc SKU B cost1k; hàng hỏng không đảo cost. |
| AC-RGOODS-031 | Đạt | I177-A S175-P S175-L | Doanh thu ròng âm hoặc 0 thì tỷ suất N/A; pending giao và thiếu nguồn -> N/A, không thay giá vốn thiếu bằng 0. |
| AC-RGOODS-032 | Đạt | I175-K1 I175-K2 | Giá trị kho lịch sử 0,330243 khác hiện tại20,330242; tồn/avg_cost_after tại cutoff, hôm nay bằng Dashboard từng số. Future movement loại. |
| AC-RGOODS-033 | Đạt | I175-K1 I175-K2 I175-K3 | SKU inactive còn tồn, âm và chi phí chính xác; đơn vị quy đổi ghi theo lượng cơ sở, tồn vật lý 1 lần; thiếu cost tồn khác0 N/A, tồn0 giá trị0. |
| AC-RGOODS-034 | Đạt | I175-K3 I175-K5 | Tồn đầu8+nhập2−xuất4=6, kế tiếp6+3−0=9; gộp theo ledger và đúng thẻ kho; ca purchase/pickup/return 0+8−2=6. |
| AC-RGOODS-035 | Đạt | I175-K3 I175-K5 I02 I08 | Booking không tạo movement; kiểm kho chỉ delta, hủy/giao/thu COD theo nguồn, giao chưa pickup không ghi kho. |
| AC-RGOODS-036 | Đạt | I175-K3 I175-K4 E175 | Cùng timestamp theo balance_version, tồn trước/sau từng movement khớp thẻ kho; liên kết chứng từ đúng ID, Admin-only. |
| AC-RGOODS-037 | Đạt | I175-K5 I175-D | Không movement trước pickup, sau pickup 1 xuất; chuyển hoàn1 nhập; test delivery retry/giao thành công không post lần nữa. |
| AC-RGOODS-038 | Đạt | U09 E01 I06 | XLSX/PDF/print toàn snapshot, ô numeric, không xuất riêng subset page. |
| AC-RGOODS-039 | Đạt | I05 I09 | ADR 0017 chỉ Admin, Staff 403 ngay cả có quyền daily.money/view.others; không rò cost/profit. |
| AC-RGOODS-040 | Đạt | E04 I06 | Audit export actual, UI pending không duplicate, fail/retry, N/A không giả 0. |
| AC-RGOODS-041 | Đạt | U05 U12 E04 E05 I05 S175-L I175-K2 I175-K6 | Empty/error/forbidden/N/A phân biệt; giá vốn thiếu của hàng hóa/giá trị kho null, tồn0 thật bằng0; ledger lệch báo409 và nêu mã hàng. |
| AC-RGOODS-042 | Đạt | I06 I175-K1 I175-K3 I175-K5 X175 | Đọc 7 mode/4 định dạng cũ và kiểm mới stock value/movement/export toàn nguồn stock/cash không đổi; audit riêng, nguồn 174/175 đối chiếu không nhân giá trị. |
| AC-RGOODS-043 | Hoãn | DEC-172-001 | Thiếu đủ 10 dòng nguồn ảnh, chỉ biết tổng; không bịa dữ liệu. |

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
| UI172-01 | [tests/ui/stage-172-chart-label.spec.ts](../../tests/ui/stage-172-chart-label.spec.ts) | 172.1 AC-RSALES-021: gross profit chart explicitly labels net sales, not gross profit |
| E172-F | [tests/e2e/stage-172-report-filters.spec.ts](../../tests/e2e/stage-172-report-filters.spec.ts) | 172.3 AC-REPORT-014 AC-REPORT-016 AC-REPORT-017 AC-RSALES-009: actual quick, regular and COD delivery sales; ID and combined report filters |
| I172-M1 | [tests/integration/stage-172-money-reports.test.ts](../../tests/integration/stage-172-money-reports.test.ts) | 172.3 AC-REPORT-025 AC-REPORT-028 AC-REPORT-029 AC-RSALES-028 AC-RSALES-031: historical sale price, separate units, capital and internal transfers, distinct customer and supplier returns |
| I172-M2 | [tests/integration/stage-172-money-reports.test.ts](../../tests/integration/stage-172-money-reports.test.ts) | 172.3 AC-RSALES-011 AC-RGOODS-017: 13,189,300 minus 2,235,000 yields 10,954,300, day 04/12 and Goods Top stay signed |
| I172-M3 | [tests/integration/stage-172-money-reports.test.ts](../../tests/integration/stage-172-money-reports.test.ts) | 172.3 AC-RSALES-024: zero and negative revenue yield N/A margin, actual 100k revenue with 150k cost loses 50k |
| UI172-M1 | [tests/ui/stage-172-money-reports.spec.ts](../../tests/ui/stage-172-money-reports.spec.ts) | 172.3 AC-RSALES-011: chart keeps 04/12 negative on correct side of zero; hover exact VND and same table total |
| UI172-M2 | [tests/ui/stage-172-money-reports.spec.ts](../../tests/ui/stage-172-money-reports.spec.ts) | 172.3 AC-RGOODS-017: one negative Goods row and both Top summaries retain negative value and unit |
| UI172-M3 | [tests/ui/stage-172-money-reports.spec.ts](../../tests/ui/stage-172-money-reports.spec.ts) | 172.3 AC-RSALES-031: return chart is currency only, no quantity sum of chai and hop |
| UI172-M4 | [tests/ui/stage-172-money-reports.spec.ts](../../tests/ui/stage-172-money-reports.spec.ts) | 172.3 AC-RSALES-024: summary shows N/A for zero/negative revenue and -50k loss instead of hiding it |
| I172-R1 | [tests/integration/stage-172-returns-and-goods-top.test.ts](../../tests/integration/stage-172-returns-and-goods-top.test.ts) | 172.3 AC-RSALES-029 AC-RGOODS-025: two returns, exact fractional net, replayed refund once, and DEC-CXL-001 cancellation rejected |
| I172-R2 | [tests/integration/stage-172-returns-and-goods-top.test.ts](../../tests/integration/stage-172-returns-and-goods-top.test.ts) | 172.3 AC-RGOODS-025: real zero-price item returns without dividing by zero or fabricating refund |
| I172-R3 | [tests/integration/stage-172-returns-and-goods-top.test.ts](../../tests/integration/stage-172-returns-and-goods-top.test.ts) | 172.3 AC-RGOODS-013 AC-RGOODS-016 AC-RGOODS-018: overlapping parent/child category scope, ungrouped row and stable two Top projections |
| UI172-R1 | [tests/ui/stage-172-goods-top.spec.ts](../../tests/ui/stage-172-goods-top.spec.ts) | 172.3 AC-RGOODS-016 AC-RGOODS-018: equal Top ranks retain order, money hover matches, filter and grouping refresh both projections |
| UI172-R2 | [tests/ui/stage-172-goods-top.spec.ts](../../tests/ui/stage-172-goods-top.spec.ts) | 172.3 AC-RSALES-029 DEC-CXL-001: both completed returns on one invoice have no cancellation action |
| I172-G1 | [tests/integration/stage-172-report-gates.test.ts](../../tests/integration/stage-172-report-gates.test.ts) | 172.3 AC-REPORT-002: permitted receipt and expense stay posted in cashbook, with no separate financial report |
| I172-G2 | [tests/integration/stage-172-report-gates.test.ts](../../tests/integration/stage-172-report-gates.test.ts) | 172.3 AC-REPORT-041 AC-RSALES-030 AC-RGOODS-006: VAT, exchange and goods-type gates reject direct requests without inferred settlement |
| I172-G3 | [tests/integration/stage-172-report-gates.test.ts](../../tests/integration/stage-172-report-gates.test.ts) | 172.3 AC-RGOODS-021: daily goods report grants no product access; full goods report and product deep link denied to Staff |
| I172-G4 | [tests/integration/stage-172-report-gates.test.ts](../../tests/integration/stage-172-report-gates.test.ts) | 172.3 AC-REPORT-041: pending delivery contributes only evidenced amount and leaves unposted cost unknown |
| UI172-G1 | [tests/ui/stage-172-report-gates.spec.ts](../../tests/ui/stage-172-report-gates.spec.ts) | 172.3 AC-REPORT-002: actual receipt and expense dialogs use only cashbook, no legacy finance links |
| UI172-G2 | [tests/ui/stage-172-report-gates.spec.ts](../../tests/ui/stage-172-report-gates.spec.ts) | 172.3 AC-REPORT-041 AC-RSALES-030 AC-RGOODS-006: live report controls never expose pending VAT, exchange or goods-type filters |
| UI172-G3 | [tests/ui/stage-172-report-gates.spec.ts](../../tests/ui/stage-172-report-gates.spec.ts) | 172.3 AC-RGOODS-021: product drilldown stays pending, viewer controls work, Staff report cannot enter catalog route |
| UI172-G4 | [tests/ui/stage-172-report-gates.spec.ts](../../tests/ui/stage-172-report-gates.spec.ts) | 172.3 AC-RSALES-030: return form shows 759000 liability separately and exposes no exchange control |
| I172-H | [tests/integration/stage-172-report-header.test.ts](../../tests/integration/stage-172-report-header.test.ts) | 172.2 AC-REPORT-009: profile name is pinned to live report snapshots and exports without exposing profile fields to Staff |
| U172-H | [tests/unit/report-output.test.ts](../../tests/unit/report-output.test.ts) | 172.2 AC-REPORT-009: escapes snapshot store name in the PDF HTML and literal spreadsheet cells |
| E172-H1 | [tests/e2e/stage-172-report-validation.spec.ts](../../tests/e2e/stage-172-report-validation.spec.ts) | 172.2 AC-REPORT-009: renamed store appears literally in live report, Excel, CSV and print |
| E172-H2 | [tests/e2e/stage-172-report-validation.spec.ts](../../tests/e2e/stage-172-report-validation.spec.ts) | 172.2 AC-REPORT-013: invalid dates, times and automatic report transitions never request a snapshot |
| UI172-H3 | [tests/ui/stage-172-invalid-range.spec.ts](../../tests/ui/stage-172-invalid-range.spec.ts) | 172.2 AC-REPORT-013: rejected range opens the filter panel and hides the previous numbers at 390 / 1440 |
| I172-L | [tests/integration/stage-171-employee-report.test.ts](../../tests/integration/stage-171-employee-report.test.ts) | 172 AC-REPORT-014: customers sharing a name show their customer code in the filter and export |

## Phần còn thiếu sau chặng 172

- DEC-172-001 đã chốt 12 mục Hoãn, gồm mặc định/kỳ/nhóm/bố cục, biểu đồ lợi nhuận (nhãn doanh thu thuần), đổi hàng, thiếu dữ liệu ảnh mẫu. Các Hoãn ADR 0017 giữ nguyên.
- AC-REPORT-014 chọn đúng ID, khách trùng tên hiện kèm mã khách; chưa có ô tìm theo SĐT. AC-RSALES-028 chi tiết mapping phí trả vẫn Pending (không tự gán phí 0), phần trả khách vs NCC đã kiểm. AC-RGOODS-013 giữ gate đa nhóm. Không tự mở các tính năng hoãn.
- [Bàn giao chặng 172](stage-172-handoff.md) ghi các test, kết quả từng lệnh và đề nghị nghiệm thu. Máy in vật lý, dữ liệu thật, UAT và production chưa kiểm chứng.


### Bằng chứng bổ sung chặng 177.7 (test đã merge qua PR 106/108/110, main 3fd99c2; I177-A mới)

| Mã | File | Tên test chính xác |
|---|---|---|
| E173 | `tests/e2e/stage-173-reports.spec.ts` | 173.1–173.6: four admin reports share viewer, every mode, Top 10 and exported snapshot on real API/PG |
| I173-S | `tests/integration/stage-173-reports.test.ts` | 173.5: duplicate seller names use distinct IDs; returned by admin attributed to originating seller; missing delivery cost stays N/A |
| I171-S | `tests/integration/stage-171-employee-report.test.ts` | 171.8 AC-EMP-34: employee rename and code change preserve seller ID/history, reports, export and inactive lookup |
| E174 | `tests/e2e/stage-174-exchange.spec.ts` | 174: F7 actual exchange, explicit partial collection, quick return and exact cash vouchers |
| X174 | `tests/integration/stage-174-exchange.test.ts` | 174 AC-SRET-51: explicit exchange 759000 against 39000 gives exactly 720000 actual refund, no invented receipts |
| X175 | `tests/integration/stage-174-exchange.test.ts` | 175.5 thirteen revenue views and profit reconcile for exchange, damaged and quick returns |
| E175 | `tests/e2e/stage-175-report-modes.spec.ts` | 175: real Admin six new report modes, sale discount, seller alias, goods profit, as-of and movement export |
| UI175 | `tests/ui/stage-175-report-modes.spec.ts` | 175 Admin mode filters, snapshot and responsive navigation 390/768/1440 (ba ca); 175 all six admin deep links fall back to daily for Staff even with money and export grants |
| S175-D | `tests/integration/stage-175-sales.test.ts` | 175.1 AC-RSALES-025/026/027: exact line/header discount, no double allocation, sale-day source and zero denominator |
| S175-P | Cùng file | 175.2 GOODS_PROFIT shares document proof and historical signed cost; groups and filters, missing pickup cost N/A |
| S175-L | Cùng file | 175.1/2 damaged legacy fixture: no inferred discount or SKU value if source proof is missing |
| I175-K1 | `tests/integration/stage-175-inventory.test.ts` | 175.3: historical signed inventory at ledger cutoff, inactive and fractional cost; current total equals dashboard exactly |
| I175-K2 | Cùng file | 175.3: unknown cost is N/A, zero stock remains zero, and future movement is excluded at asOf |
| I175-K3 | Cùng file | 175.4: half-open VN period, same timestamp by version, converted unit and actual stocktake delta match stock card; sale return/quick return in next period |
| I175-K4 | Cùng file | 175.3/4: Admin-only inventory reads and output; Staff daily report scope cannot access or export another snapshot |
| I175-K5 | Cùng file | 175.4: purchase return, pickup, carrier return and opening source identities stay aligned to stock ledger |
| I175-K6 | Cùng file | 175.3/4: enforced balance foreign key and unverified current ledger fails closed |
| I175-D | `tests/integration/delivery-workspace.test.ts` | posts physical pickup once under concurrent consent; retry/giao thành công never posts again |

| I177-A | `tests/integration/stage-175-sales.test.ts` | 177.7 AC-RSALES-034/036 and AC-RGOODS-029/031: exact seller rank, inactive original seller, goods profit and signed margin |

Ca mới I177-A: chạy chọn đúng 1/1 pass, 3 ca khác không chọn (7,90 giây) trên PostgreSQL riêng; không tính là full suite.

Chỉ đánh giá bằng chứng kỹ thuật, không tự ghi nghiệm thu Schedule hoặc dùng dữ liệu thật. ADR 0017/0024 mở 7 báo cáo, 6 mode mới và đổi/Trả nhanh; các Hoãn còn lại DEC-172-001 và gate ngoài phạm vi giữ theo quyết định từng dòng. Chặng 176 chưa merge nên không dùng bằng chứng 176.
