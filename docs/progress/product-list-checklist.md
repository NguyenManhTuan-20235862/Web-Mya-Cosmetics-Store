# Danh sách hàng hóa — Checklist triển khai

**Phạm vi:** `SCR-PRODUCT-001` của Store. **Mốc 09/12/2026:** luồng đơn vị cơ bản đã chạy local. **HH18** đã qua test PostgreSQL. Đợt **HH02–HH03** đạt kiểm thử. Phần lõi **HH12** đã qua kiểm thử API. Mốc nền `486e8a9`. Nguồn: [Đặc tả màn](../../docs-spec/02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), [Baseline hệ thống](../../docs-spec/08-system-review/System_Functional_Baseline_v1.0.md), [Ca kiểm thử](../../docs-spec/06-testing/hang-hoa/danh-sach-hang-hoa/product-ac-tc.md).

**Cập nhật gọn:** giữ ID, sửa đúng dòng đổi trạng thái. Báo trong chat theo mẫu `HH18 · Đang làm · Agent A` hoặc `HH18 · Xong · test liên quan đạt`. Chỉ tích khi đã triển khai và kiểm chứng. **Một phần** là đã có một phần chạy thật. **Mẫu** là mới có bản xem thử. Các mục **Chờ** hoặc **Hoãn** giữ nguyên đến khi có quyết định hoặc nguồn dữ liệu.

**Đợt hiện tại · 12/12/2026** — OPS-01 đã gom 88 tệp thành 4 commit đến `af59cd3`. PM-06 đang chờ chủ shop thử FS-01–07 theo [phiếu nghiệm thu](pm-06-acceptance.md). Giữ 20/44 HH hoàn tất. FE-02 chưa bắt đầu.

**Từ cụm tiếp theo:** mỗi HH ghi trạng thái và ca cần chạy bên cạnh. Chạy ca trực tiếp khi ghép, kiểm quyền và dữ liệu ngay nếu có thay đổi nghiệp vụ rủi ro cao. Gom lint, kiểm tra kiểu, build và hồi quy liên quan cuối cụm. Chỉ tích khi đã kiểm chứng.

**Phạm vi PM-06** — Chỉ nghiệm thu phần đã triển khai. FS-06 gồm phần đã kiểm của HH08, HH11–12, HH21, HH25, HH30 và HH32–35. Theo ADR 0008, Loại hàng phải ẩn. Bản hiện tại còn hiển thị mục này trong cấu hình cột và chi tiết SKU.

## 1. Danh sách, tìm kiếm và bộ lọc — FT-PROD-001–003

- [x] **HH01** — Mở danh sách dữ liệu thật. Có bảng, thanh thao tác, bộ lọc, trạng thái tải/rỗng/lỗi và nút thử lại.
- [x] **HH02** — Hàng đơn và Product cha/SKU con. Bung con riêng với mở chi tiết, mặc định sắp hàng mới trước. Test PostgreSQL và UI đạt.
- [x] **HH03** — Phân trang máy chủ theo Product cha, mặc định 20, chọn 10/20/50/100. Đếm Product và SKU riêng. Đổi lọc hoặc cỡ trang quay về trang đầu. Test PostgreSQL và UI đạt.
- [x] **HH04** — Tìm một phần mã SKU hoặc tên qua API thật.
- [x] **HH05** — Tìm một phần mã SKU, mã vạch và tên SKU/Product có dấu hoặc không dấu. Mã vạch khớp đúng hoa/thường và giữ số 0 đầu. Bộ lọc áp dụng trên cùng SKU, rồi phân trang theo Product. Bảng tự bung nhóm để hiện các SKU khớp. PostgreSQL, UI và E2E đạt.
- [x] **HH06** — Tìm nâng cao theo mã/tên và nội dung mô tả hoặc ghi chú đặt hàng. Đã kiểm hai điều kiện cùng khớp một SKU, kể cả khi nhóm có nhiều SKU. Tìm kiếm nâng cao bỏ qua ghi chú hóa đơn.
- [ ] **HH07** — Bộ lọc nhóm cha/con, thuộc tính, NCC, thương hiệu, vị trí và loại hàng. OR trong một nhóm, AND giữa nhóm trên cùng SKU. Chốt số đếm trên cây nhóm và cách chọn tất cả. **Mẫu / chờ dữ liệu danh mục**.
- [ ] **HH08** — **Đã kiểm chứng phần lọc danh sách.** Dưới định mức `tồn ≤ min`, vượt định mức `tồn > max`. Khoảng tùy chỉnh cho nhập một hoặc hai cận nguyên, tính cả điểm bằng cận. Chỉ đặt lại trang và vùng chọn khi áp dụng. Đã kiểm biên 0, bằng min/max, vượt max và tổ hợp bộ lọc trên cùng SKU. Liên kết KPI Dashboard `0 < tồn ≤ min` còn mở.
- [x] **HH09** — Lọc ngày tạo từng SKU theo mốc có sẵn hoặc khoảng dương lịch theo giờ Việt Nam. Đã kiểm biên 00:00, hết ngày Đến, tuần bắt đầu thứ Hai, 7/30 ngày gồm hôm nay và áp cùng từ khóa trước khi phân trang. Bộ lọc dự kiến hết hàng thuộc **HH36**.
- [ ] **HH10** — Lọc Tất cả/Đang/Ngừng kinh doanh, mặc định Đang kinh doanh. Lọc Bán trực tiếp khi chốt cờ theo SKU/đơn vị và nguồn bán. **Một phần:** API mặc định lấy SKU hoạt động.
- [ ] **HH11** — **Đã kiểm chứng tổng tồn và giá nhóm.** Tổng theo toàn bộ SKU khớp bộ lọc trước phân trang, mỗi SKU tính một lần. Cộng theo đơn vị cơ bản và báo riêng số SKU chưa gán. Giá nhóm lấy các SKU con khớp, giữ giá 0 và báo số SKU thiếu giá. Đã kiểm tổng qua hai trang, đổi lọc, nhiều đơn vị, SKU chưa gán và giá thiếu. Khách đặt còn mở.
- [ ] **HH12** — **Đã kiểm chứng 9/16 cột.** Mở thêm Mã vạch, Giá bán, Định mức tồn ít nhất và Định mức tồn nhiều nhất. Giữ thứ tự đã lưu, mặc định hiện có và ít nhất một cột. Đã kiểm tải lại, thử lại sau lỗi lưu, đổi tài khoản, số 0 và mã vạch có số 0 đầu. Bảy cột chưa có dữ liệu và kéo thả đổi thứ tự còn mở.
- [x] **HH13** — Đánh sao theo tài khoản và SKU. Lọc từ sao ở đầu bảng trước khi phân trang, giữ sau tải lại. Đã kiểm hai tài khoản độc lập, chỉ A1 được đánh sao trong nhóm A1/A2, lỗi lưu và gửi lặp.
- [x] **HH14** — Chọn theo ID SKU. Checkbox đầu bảng chọn trang hiện tại. Product cha chọn đúng các SKU khớp bộ lọc. Giữ lựa chọn qua trang và xóa khi đổi từ khóa hoặc bộ lọc. Đã kiểm chọn một phần, đếm không trùng, thao tác bằng bàn phím và giữ lựa chọn qua hai trang.

## 2. Đơn vị, hàng đơn, biến thể và chỉnh sửa — FT-PROD-004/007/008

- [x] **HH15** — Quản trị viên tạo, đổi tên và xóa đơn vị chưa dùng trong Thiết lập. SKU mới chọn đơn vị cơ bản bắt buộc.
- [x] **HH16** — Hiển thị số tồn nguyên kèm đơn vị trên danh sách và chi tiết. SKU chưa gán vẫn hiện số tồn.
- [x] **HH17** — Quản trị viên lọc và gán đơn vị cho SKU cũ đang hoạt động. Giữ ID, mã, tồn và chứng từ.
- [x] **HH18** — Bộ lọc **Chưa gán đơn vị** của quản trị viên gồm SKU ngừng kinh doanh còn tồn. Danh sách mặc định, quyền nhân viên kho và bộ chọn nhập hàng giữ phạm vi hiện hành. Test PostgreSQL đạt.
- [x] **HH19** — Tạo SKU đơn từ mã nhập tay, tên và đơn vị, tồn đầu 0. Chặn trùng mã và đơn vị không hợp lệ.
- [ ] **HH20** — Hoàn thiện tab Thông tin: barcode tùy chọn, nhóm, thương hiệu, NCC, vị trí, loại hàng, trọng lượng g/kg và Bán trực tiếp. Dùng danh mục chung, tạo nhanh nhóm/thương hiệu/vị trí theo quyền và phần đã chốt. Chốt trường bắt buộc, nguồn quan hệ và các thao tác tạo nhanh còn mở.
- [ ] **HH21** — **Đã kiểm chứng phần định mức.** Tạo hàng đơn, sửa riêng SKU, mặc định 5–999.999.999, kiểm số nguyên không âm và min ≤ max. Đã kiểm quyền, SKU cũ, mặc định biến thể và bản sao, lưu từng trường đã đổi và cập nhật đồng thời. Ảnh tối đa 5 (≤ 2 MB/ảnh), xử lý ảnh và hợp đồng bảng giá còn mở. Giá bán ≥ 0.
- [ ] **HH22** — Sinh mã tự động và chặn trùng mã/barcode khi lưu đồng thời. Chốt định dạng mã tự sinh và nhận diện barcode theo đơn vị.
- [ ] **HH23** — Đơn vị lốc/thùng theo từng SKU, hệ số dương, dùng chung tồn, giá gợi ý sửa được và bảo toàn hệ số lịch sử. **Chờ hợp đồng** mã nhận diện, giới hạn và quy đổi xuyên chứng từ.
- [x] **HH24** — ADMIN quản lý tên thuộc tính, người tạo nhập giá trị trên form. Tối đa 100 tổ hợp trước khi bỏ dòng, giữ nháp của tổ hợp còn lại khi sinh lại. Mã nhập tay duy nhất, barcode tùy chọn, giá nguyên VND không âm, tồn đầu 0. Một dòng lỗi thì hoàn tác cả lượt lưu và giữ form. E2E đạt ca 2 × 3, bỏ một dòng, lưu 5 SKU và nhập đúng SKU đã chọn.
- [ ] **HH25** — **Một phần đã kiểm chứng:** ADMIN/WAREHOUSE sửa mã, tên hiển thị, barcode và giá của một SKU đang kinh doanh. Chỉ lưu trường đã sửa từ lúc mở form, ghi audit giá trị trước/sau. E2E kiểm đổi mã, tìm mã mới và giữ ID, tồn, thẻ kho, PDF cũ. Áp dụng cho cả nhóm chờ quyền, phạm vi đích, xung đột và rollback.
- [x] **HH26** — ADMIN/WAREHOUSE thêm SKU cùng loại vào nhóm có sẵn hoặc chuyển hàng đơn thành nhóm sau khi xác nhận tổ hợp của SKU gốc. SKU mới có mã riêng và tồn 0. E2E kiểm nhóm 5 → 6, A1 giữ ID và 12 thỏi, A2 có 0, thẻ kho và PDF cũ giữ nguyên.
- [x] **HH27** — ADMIN/WAREHOUSE sao chép hàng đơn hoặc nhóm hàng đang kinh doanh thành Product độc lập. Điền sẵn tên, đơn vị, giá bán và tổ hợp từng SKU, cho sửa và bỏ dòng của nhóm. Nhập tay mọi mã SKU mới, barcode mặc định trống, tồn từng SKU mới bằng 0. Chỉ ghi khi Lưu, một dòng lỗi thì hoàn tác cả lượt và giữ form. Ảnh, bảng giá phụ, định mức, quy đổi, mô tả và ghi chú chờ các chức năng tương ứng. E2E đạt ca A1 giữ 12 thỏi, bản sao tồn 0 và ca sao chép đúng 5 SKU khi bảng chỉ hiện 1 SKU nguồn.
- [x] **HH28** — Lưu & Tạo thêm trên form Tạo/Sao chép mở Hàng đơn trống ngay cả khi dòng nguồn rời bảng sau làm mới. Lưu & Thêm cùng loại giữ nhóm, thuộc tính, đơn vị và giá vừa lưu, để trống mã SKU, barcode và giá trị thuộc tính mới. Tồn từng SKU mới bằng 0. Lưu lỗi giữ nháp. Hủy, Escape và bấm ngoài form hỏi xác nhận khi nháp đã sửa. Đã kiểm bàn phím và trả focus trên màn nhỏ.
- [ ] **HH29** — Dùng chung form tạo SKU đơn với Lập phiếu kiểm kho. Khi tạo từ kiểm kho, thêm SKU vào phiếu và để trống số thực tế. **Chờ** luồng Kiểm kho, nhánh nhiều biến thể giữ Pending.

## 3. Chi tiết, thẻ kho và dự báo — FT-PROD-005/006/009

- [ ] **HH30** — Chi tiết nội tuyến: chỉ một SKU mở mỗi lúc, có tab Thông tin, Mô tả/ghi chú, Thẻ kho, Tồn kho và Hàng hóa cùng loại khi có biến thể. **Một phần:** đã kiểm thuộc tính, barcode, giá đã lưu, ghi chú, định mức, tồn theo SKU và mở phiếu nhập từ Thẻ kho. Còn các trường và thao tác chưa có nguồn.
- [x] **HH31** — Xem và sửa mô tả, ghi chú đặt hàng và ghi chú hóa đơn theo SKU. Đã kiểm mở đúng phần ghi chú, lưu SKU A1 giữ nguyên A2, tải lại vẫn thấy nội dung, lỗi lưu giữ nháp và API chặn người thiếu quyền. Bản sao để trống ba trường.
- [ ] **HH32** — **Đã kiểm chứng phần tồn và định mức.** Tab Tồn kho hiện tồn thực tế, đơn vị cơ bản, hai định mức và trạng thái theo SKU. E2E nhập 5 thỏi cho A1, sửa định mức A1 thành 4–4 và lọc Vượt định mức chỉ ra A1. A2 vẫn tồn 0 và dùng định mức mặc định. Khách đặt, dự báo và giá vốn cần nguồn.
- [ ] **HH33** — **Đã kiểm chứng phần phiếu nhập.** Hiện mã phiếu, loại, thời gian, lượng, tồn trước/sau và nhà cung cấp trong 100 biến động gần nhất theo SKU. Đã kiểm giới hạn, thứ tự khi trùng thời điểm và lịch sử riêng của A1/A2. Giá vốn và biến động lượng 0 còn mở.
- [ ] **HH34** — **Đã kiểm chứng phần mở chứng từ.** Mở đúng phiếu nhập đã hoàn thành từ tab hoặc hộp thoại Thẻ kho, theo quyền ADMIN, WAREHOUSE và ACCOUNTING. Đã kiểm phiếu dùng mã/tên đã chốt sau khi đổi SKU, số tiền chính xác, xem khi PDF đang tạo, mở PDF khi sẵn sàng và chặn phiếu nháp hoặc người thiếu quyền. Xuất Excel/CSV qua Common Export còn mở.
- [ ] **HH35** — Tab Hàng hóa cùng loại có mã, tên, giá, tồn và Khách đặt của SKU con. **Một phần đã kiểm chứng:** xem SKU đang mở và các SKU cùng nhóm đang hoạt động, kể cả khi bảng chính lọc còn một mã. Có mã, tên, giá đã lưu, tồn từng SKU và tổng theo đơn vị cơ bản. Tách riêng số SKU chưa gán đơn vị. Khách đặt chờ nguồn đơn hàng.
- [ ] **HH36** — Dự kiến hết hàng từ lượng bán ròng 30 ngày lịch đã kết thúc, kèm lọc preset/khoảng ngày. **Chờ** nguồn Sales/Return, quy ước thiếu dữ liệu và tập SKU cha. Công thức ở §17.5.

## 4. Hạng mục hoãn hoặc cần chốt thêm — FT-PROD-010

- [ ] **HH37** — Xóa hàng hóa. **Hoãn** theo DEC-52/53.
- [ ] **HH38** — Ngừng kinh doanh và kích hoạt lại. **Hoãn** thao tác ghi. Cần chốt quyền và tác động với đơn đang xử lý, giữ tồn và lịch sử của SKU.
- [ ] **HH39** — In tem mã và thao tác hàng loạt. **Hoãn** đến khi chốt mẫu, quyền và phạm vi tác động.
- [ ] **HH40** — Import/xuất danh sách, icon phụ, trợ giúp và lựa chọn menu lưu phụ. **Chờ xác nhận phạm vi**. Các nút quan sát hoặc xuất hiện trong bản mẫu chưa đủ điều kiện bật trên dữ liệu thật.

Liên kết kênh bán, âm lịch, tích điểm, nhãn hàng và đa kho nằm ngoài phạm vi màn này. Quản lý lô/HSD và ghi biến động tồn thuộc thiết kế Inventory.

## 5. Nghiệm thu màn

- [ ] **HH41** — Chốt và kiểm quyền tại API, giao dịch, audit, chống trùng, đồng thời, rollback và tương thích dữ liệu cũ theo các luồng được bật. OpenAPI và client sinh phải khớp.
- [ ] **HH42** — Kiểm tải/rỗng/lỗi/thành công/thiếu quyền, bàn phím, focus và bố cục desktop/mobile. Chạy các AC/TC tương ứng với chức năng được bật. Các mục hoãn phải ở trạng thái an toàn trên UI và API.
- [x] **HH43** — Kiểm thử hồi quy bản ghép. Ca bố cục chờ trang đầu cập nhật trước khi đo, đạt 6/6 lượt chạy riêng. Đợt HH25 đạt 30/30 UI liên quan, 3/3 E2E, gồm sửa SKU sau nhập và xem PDF cũ. Chạy lại khi bổ sung luồng mới.
- [ ] **HH44** — PM-06 chờ chủ shop xác nhận từng gói FS-01–07. Ngày 12/12/2026, bản `af59cd3` đạt unit 21/21, integration 78/78, UI 76/76 và E2E 8/8 trên môi trường thử. Còn nghiệm thu phạm vi phát hành, rà diff, migration, sao lưu và diễn tập khôi phục trên staging.

**Bằng chứng đợt đơn vị cơ bản:** migration, lint, kiểm tra kiểu và build đạt, 5 test đơn vị, 8 test PostgreSQL và 15 ca UI liên quan đạt. Đã xác minh đăng nhập và mở màn local. E2E đầy đủ và nghiệm thu chủ shop còn mở.

**Bằng chứng đợt này:** `pg_dump -Fc`, `pg_restore --list`, `pnpm db:migrate` đạt cho 003/004 local, số SKU/tồn/thẻ kho/chứng từ khớp trước–sau. `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 10/10, `pnpm test:integration` 16/16, `pnpm test:ui` 19/19 ở lượt cuối, E2E Playwright cô lập 2/2. Ca kích thước bảng ở bản mẫu lệch 6 px một lần, đạt bốn lượt chạy riêng và lượt chạy lại cả bộ. Đăng nhập và hộp chọn cột local đã kiểm tra trên API thật. Nghiệm thu và phục hồi backup trên staging còn mở.

**Bằng chứng HH24:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 25/25, `pnpm test:ui` 22/23, E2E Playwright cô lập 3/3. `pg_dump -Fc`, `pg_restore --list` và `pnpm db:migrate` đạt cho 005 local. Số SKU, tổng tồn, số dòng thẻ kho và chứng từ giữ nguyên. Đã đăng nhập, mở Thiết lập thuộc tính và form biến thể qua API local thật.

**Bằng chứng HH05/HH43:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 40/40, `pnpm test:ui` 24/24 và ca phân trang chạy riêng 6/6. E2E Playwright cô lập 3/3. Đã cập nhật API local và kiểm tra tìm kiếm từ trình duyệt qua API thật. Chưa đo hiệu năng ở quy mô production và chưa kiểm thử khôi phục trên staging.

**Bằng chứng HH35:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 43/43, `pnpm test:ui` 25/25, E2E Playwright cô lập 3/3. Đã cập nhật API local và kiểm SKU đơn qua API thật. E2E kiểm tab đủ 5 SKU khi bảng chính lọc còn một SKU và tồn cập nhật sau khi nhập.

**Bằng chứng HH25:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 52/52, `pnpm test:ui` 30/30, E2E Playwright cô lập 3/3. Đã cập nhật API local và mở form để kiểm tra ở chế độ đọc. E2E xác nhận mã mới tìm được, tồn và thẻ kho giữ nguyên, PDF cũ giống từng byte.

**Bằng chứng HH26:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 58/58 trên `mya_test`, `pnpm test:ui` 32/32. Chạy lại hai ca HH26 đạt 2/2, gồm form chuyển hàng đơn trên màn 390 px. `node .local/run-hh43.mjs e2e 530547b6` với Keycloak và cơ sở dữ liệu cô lập đạt 3/3 sau khi cấp tài khoản WAREHOUSE mẫu cho bộ test. Form đã mở trên Store local bằng phiên thật. HH26 dùng schema hiện có. Nghiệm thu chủ shop và khôi phục trên staging vẫn chờ.

**Bằng chứng HH27:** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 61/61 trên `mya_test`, `pnpm test:ui` 64/64 trước khi bổ sung chỉnh tên từng SKU và 15/15 ca liên quan trên bản cuối. `node .local/run-hh43.mjs e2e 530547b6` đạt 5/5 với Keycloak và DB riêng. Kiểm tra phiên thật và form hàng đơn trên local ở chế độ chỉ xem. Đã nạp lại API local bản cuối và xác nhận đăng nhập, danh sách. HH27 dùng schema hiện có. Nghiệm thu chủ shop và khôi phục trên staging vẫn chờ.

**Bằng chứng HH28:** `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 19/19, `pnpm test:integration` 61/61 trên `mya_test`, `pnpm test:ui` 65/65 sau khi sửa focus trả về từ hộp xác nhận trên màn nhỏ. `node .local/run-hh43.mjs e2e 530547b6` đạt 5/5 trên DB riêng, gồm nhóm 5 → 6 → 7 SKU sau hai lượt lưu, trùng tổ hợp giữ nháp, SKU mới tồn 0 và form Sao chép chuyển sang Hàng đơn. Đã mở form và thử bỏ nháp trên Store local bằng phiên thật. HH28 dùng API và schema hiện có. Nghiệm thu chủ shop và khôi phục trên staging vẫn chờ.

**Bằng chứng HH31 + HH06 + HH09 (10/12/2026):** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. `pnpm test:unit` 21/21, `pnpm test:integration` 70/70 trên `mya_test`, `pnpm test:ui` 69/69. `node .local/run-hh43.mjs e2e 530547b6` đạt 6/6 với Keycloak và DB riêng. Đã sao lưu local bằng `pg_dump -Fc`, kiểm danh mục bằng `pg_restore --list`, nạp migration 006 và đối chiếu số SKU, tổng tồn, thẻ kho và chứng từ trước–sau. Đã đăng nhập, mở form ghi chú, tìm nâng cao và bộ lọc ngày trên API local thật. Nghiệm thu chủ shop và diễn tập khôi phục trên staging vẫn chờ.

**Bằng chứng HH13 + HH14 (10/12/2026):** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. Kiểm nhanh API 3/3 và `pnpm test:ui tests/ui/product-selection.spec.ts` 2/2. Hồi quy `pnpm test:unit` 21/21, `pnpm test:integration` 71/71 trên `mya_test`, `pnpm test:ui` 70/71. Ca bản mẫu Sổ quỹ hết thời gian chờ ở lượt chung và đạt 1/1 khi chạy `pnpm test:ui --last-failed`. `node .local/run-hh43.mjs e2e 4d13a214` đạt 7/7 với Keycloak và DB riêng. Đã sao lưu local bằng `pg_dump -Fc`, xác minh danh mục bằng `pg_restore --list`, nạp migration 007 và đối chiếu số SKU, tổng tồn, thẻ kho và chứng từ trước–sau. Đã kiểm đăng nhập, lọc sao và chọn SKU trên Store local ở 390 và 1440 px. Nghiệm thu chủ shop và diễn tập khôi phục trên staging vẫn chờ.

**Bằng chứng HH21 + HH08 + HH32 (11/12/2026):** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. Kiểm nhanh `pnpm exec vitest run` với ba bộ liên quan đạt 33/33 và Playwright bốn ca form/lọc/tab đạt 4/4 sau khi sửa áp dụng khoảng tồn. `pnpm test:unit` 21/21, `pnpm test:integration` 75/75 trên `mya_test`, hồi quy `pnpm test:ui` cho Hàng hóa, đơn vị và nhập hàng đạt 40/40 trên bản cuối. `node .local/run-hh43.mjs e2e 80213208` đạt 8/8 với Keycloak và DB riêng. Đã sao lưu local bằng `pg_dump -Fc`, kiểm danh mục bằng `pg_restore --list`, nạp migration 008, kiểm mặc định SKU cũ và đối chiếu tồn, thẻ kho, chứng từ và sao trước–sau. Đã kiểm tab Tồn kho và lọc theo một cận âm trên Store local bằng phiên thật. Nghiệm thu chủ shop và diễn tập khôi phục trên staging vẫn chờ.

**Bằng chứng HH33 + HH34 (11/12/2026):** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. Kiểm nhanh `pnpm exec vitest run tests/integration/receipt-history-http.test.ts` đạt 2/2 và `pnpm test:ui tests/ui/stock-ledger-receipt.spec.ts` đạt 1/1. `pnpm test:unit` 21/21, `pnpm test:integration` 77/77 trên `mya_test`, hồi quy `pnpm test:ui` cho Hàng hóa, Thẻ kho, đơn vị và nhập hàng đạt 41/41. `node .local/run-hh43.mjs e2e 33343334` đạt 8/8 với Keycloak và DB riêng, gồm mở phiếu gốc khi đã đổi SKU, đối chiếu đúng số tiền và cùng PDF, SKU cùng nhóm còn 0 và thẻ kho rỗng. Đã nạp lại API Store local trên schema hiện có và mở phiếu thật ở 390 px, kiểm Escape trả focus về mã phiếu. Nghiệm thu chủ shop và diễn tập khôi phục trên staging vẫn chờ.

**Bằng chứng HH11 + HH12 (11/12/2026):** `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` đạt. Kiểm nhanh `pnpm exec vitest run` cho product-catalog và product-list-columns đạt 27/27, hai ca UI về tổng nhiều trang và lưu cột theo tài khoản đạt 2/2. `pnpm test:unit` 21/21, `pnpm test:integration` 78/78 trên `mya_test`, hồi quy `pnpm test:ui` cho Hàng hóa, Thẻ kho, đơn vị và nhập hàng 42/42. `node .local/run-hh43.mjs e2e 11121112` đạt 8/8 với Keycloak và DB riêng, gồm tổng 5 thỏi sau nhập, giá nhóm 0–120.000 ₫ và lọc A1 còn 0 ₫, bật bốn cột và tải lại. Đã nạp lại API Store local trên schema hiện có, đối chiếu tổng qua hai trang API và mở cấu hình bốn cột trong phiên thật. Nghiệm thu chủ shop và diễn tập khôi phục trên staging vẫn chờ.
