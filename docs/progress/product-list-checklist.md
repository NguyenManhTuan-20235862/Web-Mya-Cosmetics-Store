# Danh sách hàng hóa — Checklist triển khai

**Đã chốt giai đoạn 1 trên bản local ngày 17/12/2026.** Chủ shop đã nghiệm thu đủ **34/44 HH** và xác nhận phần Danh sách hàng hóa đã kiểm ở chặng 26–34. Khi đó mười mục còn mở, xem kết quả đối chiếu bên dưới. Mốc này chưa phê duyệt phát hành, tích hợp Origin hay nghiệm thu các phân hệ liên quan.

**Đối chiếu 27/12/2026:** 43/44 HH đạt trên dữ liệu mẫu. Chín mục trước đây mở (HH11, 12, 30, 32, 33, 35, 36, 38, 42) đã có bằng chứng trong [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Chưa kiểm trên dữ liệu thật của shop.

| Mục còn mở | Khi nào kiểm tiếp |
|---|---|
| HH44 | Hoãn theo DEC-166-001: chờ dữ liệu thật, máy chủ và diễn tập khôi phục trên staging. |

Xem [bằng chứng và điều kiện nghiệm thu từng mục](../archive/stages-01-34/hang-hoa-acceptance-readiness.md). Các mốc dưới đây ghi nhận tiến độ tại thời điểm từng chặng.

**Phạm vi:** `SCR-PRODUCT-001` của Store. **Mốc 09/12/2026:** luồng đơn vị cơ bản đã chạy local. **HH18** đã qua test PostgreSQL. Đợt **HH02–HH03** đạt kiểm thử. Phần lõi **HH12** đã qua kiểm thử API. Mốc nền `486e8a9`. Nguồn: [Đặc tả màn](../../docs-spec/02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), [Baseline hệ thống](../../docs-spec/08-system-review/System_Functional_Baseline_v1.0.md), [Ca kiểm thử](../../docs-spec/06-testing/hang-hoa/danh-sach-hang-hoa/product-ac-tc.md).

**Cập nhật gọn:** giữ ID, sửa đúng dòng đổi trạng thái. Báo trong chat theo mẫu `HH18 · Đang làm · Agent A` hoặc `HH18 · Xong · test liên quan đạt`. Chỉ tích khi đã triển khai và kiểm chứng. **Một phần** là đã có một phần chạy thật. **Mẫu** là mới có bản xem thử. Các mục **Chờ** hoặc **Hoãn** giữ nguyên đến khi có quyết định hoặc nguồn dữ liệu.

**Chặng 3 · 12/12/2026** — Chủ shop đã nghiệm thu [FS-01–07](../archive/stages-01-34/pm-06-acceptance.md), ARC-01, ARC-02, DOC-01 và [DB-01–03](../archive/stages-01-34/stage-3-verification.md). OPS-01 đã gom 88 tệp thành 4 commit đến `af59cd3`. Đã kiểm chứng **21/44 HH**. FE-02 và API-02 đang làm.

**Chặng 4 · 13/12/2026** — Đã kiểm chứng **22/44 HH**. Chủ shop đã duyệt [ARC-03](../../docs-spec/07-management/employee-permission-catalog-v0.2.md). [Kết quả kiểm tra](../archive/stages-01-34/stage-4-verification.md). FE-02 còn 3 cột HH12, API-02 còn danh mục, thẻ kho đa nguồn và quyền phiên.

**Chặng 5 · 16/12/2026** — Chủ shop đã nghiệm thu BE-02 và DB-04. Đã kiểm **23/44 HH** cho các luồng đang bật. [Báo cáo kiểm tra](../archive/stages-01-34/stage-5-verification.md). Chủ shop đã nghiệm thu DB-05, BE-03 và SEC-02 ngày 16/12/2026. API-02 đã thêm quyền phiên, còn danh mục và thẻ kho đa nguồn.

**Chặng 6 · 16/12/2026** — Chủ shop đã nghiệm thu DB-14 và HH22. Đã kiểm chứng **24/44 HH**. [Báo cáo kiểm tra](../archive/stages-01-34/stage-6-verification.md).

**Chặng 7 · 16/12/2026** — API nhóm hàng, thương hiệu, vị trí của BE-04/API-02 đã kiểm tra, BE-04 đã được nghiệm thu tại [chặng 141](../archive/stages-123-143/stage-141-schedule-checklist.md), API-02 còn mở. Tại chặng 7, HH20/FE-03 chưa nối giao diện; giữ **24/44 HH**. [Báo cáo kiểm tra](../archive/stages-01-34/stage-7-verification.md).

**Chặng 8 · 16/12/2026** — Đã nối và kiểm tra form tạo/sửa nhóm hàng, thương hiệu, vị trí, trọng lượng. HH20/FE-03 mới một phần; tổng vẫn **24/44 HH**. [Báo cáo kiểm tra](../archive/stages-01-34/stage-8-verification.md).

**Chặng 9 · 16/12/2026** — Chủ shop đã nghiệm thu HH20; **25/44 HH** hoàn tất. [Báo cáo kiểm tra](../archive/stages-01-34/stage-9-verification.md).

**Chặng 10 · 16/12/2026** — HH20 đã nghiệm thu, **25/44 HH**. Phần ảnh HH21 đã kiểm kỹ thuật; chờ chủ shop nghiệm thu. [Báo cáo kiểm tra](../archive/stages-01-34/stage-10-verification.md).

**Chặng 11 · 16/12/2026** — Chủ shop đã nghiệm thu HH23/BE-06; **26/44 HH** hoàn tất. [Báo cáo kiểm tra](../archive/stages-01-34/stage-11-verification.md).

**Chặng 12 · 16/12/2026** — Chủ shop đã nghiệm thu HH25 trên bản local; **27/44 HH**. Production vẫn tắt. [Báo cáo kiểm tra](../archive/stages-01-34/stage-12-verification.md).

**Chặng 13 · 16/12/2026** — Chủ shop đã nghiệm thu HH21 (ảnh và bảng giá phụ) trên bản local; **28/44 HH** hoàn tất. Chưa deploy. [Báo cáo kiểm tra](../archive/stages-01-34/stage-13-verification.md).

**Chặng 14 · 16/12/2026** — Cột Hình ảnh HH12 đã được chủ shop nghiệm thu local. **13/15 cột HH12** đã kiểm kỹ thuật; tổng vẫn **28/44 HH**. [Báo cáo kiểm tra](../archive/stages-01-34/stage-14-verification.md).

**Chặng 15 · 16/12/2026** — BE-05 đã đối chiếu AC-31/32; HH38 đã có luồng đổi trạng thái ở Danh sách hàng hóa và luồng nhập hiện tại trên bản thử. Chờ nghiệm thu local, chưa bật production, giữ **28/44 HH**. [Báo cáo kiểm tra](../archive/stages-01-34/stage-15-verification.md).

**Chặng 16 · 16/12/2026** — Chủ shop đã nghiệm thu đổi trạng thái hàng loạt HH39 trên bản local; **29/44 HH** hoàn tất. Không bật production. [Báo cáo kiểm tra](../archive/stages-01-34/stage-16-verification.md).

**Chặng 17 · 16/12/2026** — Chủ shop đã nghiệm thu HH40 trên bản local; xuất XLSX/CSV theo bộ lọc và cấu hình cột. **30/44 HH** hoàn tất. [Báo cáo kiểm tra](../archive/stages-01-34/stage-17-verification.md).

**Chặng 18 · 16/12/2026** — Chủ shop đã nghiệm thu HH37 trên bản local: xóa từng SKU đủ điều kiện. **31/44 HH** hoàn tất. [Báo cáo kiểm tra](../archive/stages-01-34/stage-18-verification.md).

**Chặng 19 · 16/12/2026** — Chủ shop đã nghiệm thu HH34 trên bản local: mở chứng từ và xuất Thẻ kho Excel/CSV. **32/44 HH** đã nghiệm thu. [Báo cáo kiểm tra](../archive/stages-01-34/stage-19-verification.md).

**Chặng 20–24 · nghiệm thu local 17/12/2026** — Chủ shop đã nghiệm thu HH08 và phần đã làm của HH32, HH33, HH42, HH44. **33/44 HH** đã nghiệm thu. Các phần chưa có nguồn và diễn tập staging vẫn mở. [Checklist nghiệm thu một lượt](../archive/stages-01-34/stage-20-24-acceptance.md).

**Chặng 25 · 17/12/2026** — Chủ shop đã nghiệm thu HH29 trên bản local: tạo SKU từ phiếu kiểm kho và lưu phiếu tạm. **34/44 HH** đã nghiệm thu. [Báo cáo kiểm tra](../archive/stages-01-34/stage-25-verification.md).

**Chặng 26–30 · 17/12/2026** — Đã kiểm Phiếu đặt/Khách đặt, cân bằng Kiểm kho và nguồn Thẻ kho, nền POS nội bộ, hồi quy quyền và khôi phục PostgreSQL/PDF thử riêng. **34/44 HH** đã nghiệm thu; không tự đóng phần mới hoặc staging. [Checklist nghiệm thu chung](../archive/stages-01-34/stage-26-30-acceptance.md).

**Từ cụm tiếp theo:** mỗi HH ghi trạng thái và ca cần chạy bên cạnh. Chạy ca trực tiếp khi ghép, kiểm quyền và dữ liệu ngay nếu có thay đổi nghiệp vụ rủi ro cao. Gom lint, kiểm tra kiểu, build và hồi quy liên quan cuối cụm. Chỉ tích khi đã kiểm chứng.

**Chặng 31–32 · 17/12/2026** — Đã kiểm chuyển toàn bộ Phiếu đặt sang hóa đơn tiền mặt trên bản thử và phép tính tồn khả dụng web nội bộ. Chưa nối Origin hoặc bật dự báo; giữ **34/44 HH đã nghiệm thu**. [Bằng chứng kiểm thử](../archive/stages-01-34/stage-31-32-verification.md).

**Chặng 33–34 · 17/12/2026** — Thẻ kho có chứng từ bán/trả đã ghi trong bản thử; đã kiểm SKU ngừng và phục hồi PostgreSQL/PDF có chứng từ POS. **34/44 HH đã nghiệm thu.** [Bảng đối chiếu nghiệm thu chung](../archive/stages-01-34/hang-hoa-acceptance-readiness.md).

**Phạm vi PM-06** — Chỉ nghiệm thu phần đã triển khai. FS-06 gồm phần đã kiểm của HH08, HH11–12, HH21, HH25, HH30 và HH32–35. Theo ADR 0008, Loại hàng phải ẩn. Chặng 3 đã ẩn mục này ở cấu hình cột, bộ lọc và chi tiết SKU.

## 1. Danh sách, tìm kiếm và bộ lọc — FT-PROD-001–003

- [x] **HH01** — Mở danh sách dữ liệu thật. Có bảng, thanh thao tác, bộ lọc, trạng thái tải/rỗng/lỗi và nút thử lại.
- [x] **HH02** — Hàng đơn và Product cha/SKU con. Bung con riêng với mở chi tiết, mặc định sắp hàng mới trước. Test PostgreSQL và UI đạt.
- [x] **HH03** — Phân trang máy chủ theo Product cha, mặc định 20, chọn 10/20/50/100. Đếm Product và SKU riêng. Đổi lọc hoặc cỡ trang quay về trang đầu. Test PostgreSQL và UI đạt.
- [x] **HH04** — Tìm một phần mã SKU hoặc tên qua API thật.
- [x] **HH05** — Tìm một phần mã SKU, mã vạch và tên SKU/Product có dấu hoặc không dấu. Mã vạch khớp đúng hoa/thường và giữ số 0 đầu. Bộ lọc áp dụng trên cùng SKU, rồi phân trang theo Product. Bảng tự bung nhóm để hiện các SKU khớp. PostgreSQL, UI và E2E đạt.
- [x] **HH06** — Tìm nâng cao theo mã/tên và nội dung mô tả hoặc ghi chú đặt hàng. Đã kiểm hai điều kiện cùng khớp một SKU, kể cả khi nhóm có nhiều SKU. Tìm kiếm nâng cao bỏ qua ghi chú hóa đơn.
- [x] **HH07** — Lọc cây nhóm, thuộc tính, nhà cung cấp, thương hiệu và vị trí. Chọn nhiều giá trị trong cùng loại theo OR, kết hợp các loại theo AND trên cùng SKU. Đã kiểm nhóm cha gồm nhóm con, đếm theo [M1](../../docs-spec/08-system-review/System_Pending_Resolution_v1.0.md), quyền API, tìm và chọn tất cả, áp dụng, tải lại, xóa lọc. Dữ liệu nhóm, thương hiệu và vị trí do DB-03 cung cấp. Giao diện quản lý danh mục thuộc BE-04 và phần Thiết lập.
- [x] **HH08** — **Đã nghiệm thu local ngày 17/12/2026.** Dưới định mức `tồn ≤ min`, vượt định mức `tồn > max`. Khoảng tùy chỉnh cho nhập một hoặc hai cận nguyên, tính cả điểm bằng cận. Chỉ đặt lại trang và vùng chọn khi áp dụng. Đã kiểm biên 0, bằng min/max, vượt max và tổ hợp bộ lọc trên cùng SKU. KPI Sắp hết hàng đã liên kết danh mục, cùng đếm SKU đang kinh doanh có `0 < tồn ≤ min`.
- [x] **HH09** — Lọc ngày tạo từng SKU theo mốc có sẵn hoặc khoảng dương lịch theo giờ Việt Nam. Đã kiểm biên 00:00, hết ngày Đến, tuần bắt đầu thứ Hai, 7/30 ngày gồm hôm nay và áp cùng từ khóa trước khi phân trang. Bộ lọc dự kiến hết hàng thuộc **HH36**.
- [x] **HH10** — Đã kiểm trạng thái và Bán trực tiếp theo [ADR 0008](../adr/0008-product-info-tab.md). ADMIN và Staff có product.view cùng product.inactive.view được xem SKU ngừng. HH18 vẫn chỉ dành cho ADMIN.
- [x] **HH11** — **Đã kiểm chứng tổng tồn và giá nhóm.** Tổng theo toàn bộ SKU khớp bộ lọc trước phân trang, mỗi SKU tính một lần. Cộng theo đơn vị cơ bản và báo riêng số SKU chưa gán. Giá nhóm lấy các SKU con khớp, giữ giá 0 và báo số SKU thiếu giá. Đã kiểm tổng qua hai trang, đổi lọc, nhiều đơn vị, SKU chưa gán và giá thiếu. Đã đối chiếu tổng Khách đặt từ phiếu OPEN theo đơn vị, cả khi qua nhiều trang; chuyển hóa đơn tiền mặt tại quầy đã kiểm trên fixture; chưa nối Origin/giao hàng. **Đạt, đối chiếu 27/12/2026:** Khách đặt từ đơn website và chuyển sang giao hàng đã có test; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH12** — Đã kiểm **14/15 cột** trên bản thử khi bật Khách đặt. Cột Hình ảnh dùng ảnh đầu của SKU, đã nghiệm thu local ngày 16/12/2026. Đã ẩn Loại hàng, kiểm Nhóm hàng, Thương hiệu, Vị trí, cấu hình cũ, kéo thả, nút lên/xuống và lưu theo tài khoản. [Khách đặt](../archive/stages-01-34/stage-26-30-acceptance.md) đã kiểm hiển thị và xuất theo quyền. Còn Dự kiến hết hàng, chờ BE-21 đủ dữ liệu bán và trả trong 30 ngày lịch đã kết thúc. **Đạt, đối chiếu 27/12/2026:** đủ 15 cột, gồm Dự kiến hết hàng; cột này ẩn khi chưa đủ lịch sử 30 ngày; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH13** — Đánh sao theo tài khoản và SKU. Lọc từ sao ở đầu bảng trước khi phân trang, giữ sau tải lại. Đã kiểm hai tài khoản độc lập, chỉ A1 được đánh sao trong nhóm A1/A2, lỗi lưu và gửi lặp.
- [x] **HH14** — Chọn theo ID SKU. Checkbox đầu bảng chọn trang hiện tại. Product cha chọn đúng các SKU khớp bộ lọc. Giữ lựa chọn qua trang và xóa khi đổi từ khóa hoặc bộ lọc. Đã kiểm chọn một phần, đếm không trùng, thao tác bằng bàn phím và giữ lựa chọn qua hai trang.

### Ca kiểm FE-02 · HH07 / HH10 / HH12 (12–13/12/2026)

- **HH07** — PostgreSQL và HTTP đã kiểm hai SKU cùng Product chỉ khớp từng phần, nhiều vị trí không nhân tồn, đếm nhóm cha trước lọc nhóm, phiếu hoàn thành gắn NCC, tham số sai 422, quyền thiếu 403. Cần product.view và thêm supplier.view cho bộ lọc nhà cung cấp. Playwright đã kiểm “Chọn tất cả” trong kết quả tìm, chọn cha gồm con, đổi trang về 1, kết hợp và xóa lọc. Không có từ khóa thì toàn cây được chọn.
- **HH10** — [API](../../tests/integration/product-notes-http.test.ts) và [giao diện](../../tests/ui/catalog-business-filters.spec.ts) đạt. Mặc định Đang kinh doanh, ngoài quyền yêu cầu Tất cả/Ngừng trả 403. Kiểm HH18 khi chọn lại Đang kinh doanh, cờ Bán trực tiếp theo đơn vị cơ bản, kết hợp HH07, đặt lại trang, tải lại URL và xóa lọc.
- **HH12** — Playwright đã kiểm 15 lựa chọn, cột khóa, giá 0, mã vạch có số 0 đầu, ít nhất một cột, đổi thứ tự, thử lại sau lỗi, tải lại và hai tài khoản. PostgreSQL đã kiểm cấu hình cũ chỉ có Loại hàng quay về mặc định. Đã kiểm [Hình ảnh](../archive/stages-01-34/stage-14-verification.md) và [Khách đặt](../archive/stages-01-34/stage-26-30-acceptance.md). Khi đủ dữ liệu, kiểm cột Dự kiến hết hàng cùng HH36.

## 2. Đơn vị, hàng đơn, biến thể và chỉnh sửa — FT-PROD-004/007/008

- [x] **HH15** — Quản trị viên tạo, đổi tên và xóa đơn vị chưa dùng trong Thiết lập. SKU mới chọn đơn vị cơ bản bắt buộc.
- [x] **HH16** — Hiển thị số tồn nguyên kèm đơn vị trên danh sách và chi tiết. SKU chưa gán vẫn hiện số tồn.
- [x] **HH17** — Quản trị viên lọc và gán đơn vị cho SKU cũ đang hoạt động. Giữ ID, mã, tồn và chứng từ.
- [x] **HH18** — Bộ lọc **Chưa gán đơn vị** của quản trị viên gồm SKU ngừng kinh doanh còn tồn. Danh sách mặc định, quyền nhân viên kho và bộ chọn nhập hàng giữ phạm vi hiện hành. Test PostgreSQL đạt.
- [x] **HH19** — Tạo SKU đơn từ mã nhập tay, tên và đơn vị, tồn đầu 0. Chặn trùng mã và đơn vị không hợp lệ.
- [x] **HH20** — Chủ shop đã nghiệm thu ngày 16/12/2026: Tên, Nhóm, Đơn vị cơ bản; chọn/tạo nhanh danh mục; g/kg và NCC theo quyền. Kiểm bốn đường tạo, sửa hàng cũ chưa nhóm và giữ phiếu nhập đã chốt.
- [x] **HH21** — [Hồi quy chặng 35](../../tests/e2e/receiving.spec.ts#L806) đã kiểm cuộn tới ảnh, giải mã, thứ tự và bỏ ảnh đã lưu. Định mức đã kiểm trước đó. Phần ảnh đã kiểm: tối đa 5 ảnh/SKU, mỗi ảnh ≤ 2 MiB; xem, sắp xếp và bỏ ảnh. Bảng giá phụ đã nối theo SKU × đơn vị bán. Ô trống không ghi giá; 0 là giá 0. **Xong** chỉ giữ nháp; chỉ ghi khi lưu hàng hóa. Chủ shop đã nghiệm thu HH21 trên bản local ngày 16/12/2026.
- [x] **HH22** — Chủ shop đã nghiệm thu mã hàng tự sinh cùng DB-14 ngày 16/12/2026. Mã tự sinh SP có ít nhất 6 chữ số theo [ADR 0009](../adr/0009-auto-codes.md). Kiểm tránh mã nhập tay, lưu đồng thời không trùng mã/barcode và rollback không mất số.
- [x] **HH23** — Chủ shop đã nghiệm thu ngày 16/12/2026: thêm/sửa/ngừng đơn vị theo SKU, giá gợi ý và giá riêng, cờ Bán trực tiếp; nhập 2 hộp × 6 chai = 12 chai, khóa hệ số đã dùng và không đổi phiếu cũ.
- [x] **HH24** — ADMIN quản lý tên thuộc tính, người tạo nhập giá trị trên form. Tối đa 100 tổ hợp trước khi bỏ dòng, giữ nháp của tổ hợp còn lại khi sinh lại. Mã nhập tay duy nhất, barcode tùy chọn, giá nguyên VND không âm, tồn đầu 0. Một dòng lỗi thì hoàn tác cả lượt lưu và giữ form. E2E đạt ca 2 × 3, bỏ một dòng, lưu 5 SKU và nhập đúng SKU đã chọn.
- [x] **HH25** — Chủ shop đã nghiệm thu local ngày 16/12/2026. Sửa riêng SKU và sửa thông tin chung có xem trước, xác nhận, kiểm xung đột và rollback nguyên tử. Production vẫn tắt. Giá, mã, mã vạch, tồn và trường riêng không lan sang SKU khác.
- [x] **HH26** — Tài khoản có product.view, product.create và price.edit thêm SKU cùng loại vào nhóm có sẵn hoặc chuyển hàng đơn thành nhóm sau khi xác nhận tổ hợp của SKU gốc. SKU mới có mã riêng và tồn 0. E2E kiểm nhóm 5 → 6, A1 giữ ID và 12 thỏi, A2 có 0, thẻ kho và PDF cũ giữ nguyên.
- [x] **HH27** — Tài khoản có product.view và product.create sao chép hàng đơn hoặc nhóm hàng đang kinh doanh thành Product độc lập. Điền sẵn tên, đơn vị, giá bán và tổ hợp từng SKU, cho sửa và bỏ dòng của nhóm. Nhập mã cho từng SKU hoặc để trống để Store [tự cấp mã SP](../../tests/integration/product-copy.test.ts#L116), barcode mặc định trống, tồn từng SKU mới bằng 0. Chỉ ghi khi Lưu, một dòng lỗi thì hoàn tác cả lượt và giữ form. Không tự chép giá phụ. Việc sao chép ảnh, định mức, quy đổi, mô tả và ghi chú cần kiểm riêng. E2E đạt ca A1 giữ 12 thỏi, bản sao tồn 0 và ca sao chép đúng 5 SKU khi bảng chỉ hiện 1 SKU nguồn.
- [x] **HH28** — Lưu & Tạo thêm trên form Tạo/Sao chép mở Hàng đơn trống ngay cả khi dòng nguồn rời bảng sau làm mới. Lưu & Thêm cùng loại giữ nhóm, thuộc tính, đơn vị và giá vừa lưu, để trống mã SKU, barcode và giá trị thuộc tính mới. Tồn từng SKU mới bằng 0. Lưu lỗi giữ nháp. Hủy, Escape và bấm ngoài form hỏi xác nhận khi nháp đã sửa. Đã kiểm bàn phím và trả focus trên màn nhỏ.
- [x] **HH29** — **Chủ shop đã nghiệm thu local ngày 17/12/2026.** Tạo SKU đơn ngay trong phiếu kiểm, tự thêm dòng với Thực tế trống, giữ các dòng và ghi chú đang nhập. Lưu tạm không đổi tồn; mở lại đúng dữ liệu đã lưu. Không hiện nhánh tạo nhiều biến thể. FE-08 còn chỉnh sửa nháp đã lưu, cân bằng/hủy và nhập Excel.

### Chặng 148 · BE-05 / FE-02 / FE-03 — Bộ lọc và form (23/12/2026)

Hồi quy local trên dữ liệu thử, nền main `8c3f1e5` cùng thay đổi Thẻ kho chặng 148. Không sửa nghiệp vụ vì các ca liên quan đã đạt; đề nghị chủ shop nghiệm thu phần đã bật, không đánh dấu nghiệm thu thay.

| Mã | Tiêu chí | Kết quả local | Bằng chứng |
|---|---|---|---|
| BE-05 | PRD-AC-04/41: OR trong nhóm, AND giữa nhóm trên cùng SKU; cập nhật nhóm chỉ whitelist, giữ giá riêng | Đạt, chờ nghiệm thu | [catalog-master-data.test.ts](../../tests/integration/catalog-master-data.test.ts), [catalog-settings-http.test.ts](../../tests/integration/catalog-settings-http.test.ts), [group-shared-edit.spec.ts](../../tests/e2e/group-shared-edit.spec.ts) HH25 |
| FE-02 | PRD-AC-01/04/25/26/27/36: cột theo tài khoản, kéo thả, cây nhóm, trạng thái, thuộc tính và dấu tồn | Đạt phạm vi đã bật; Dự kiến hết hàng chưa có (BE-21) | [product-list-columns.spec.ts](../../tests/ui/product-list-columns.spec.ts), [catalog-filters.spec.ts](../../tests/ui/catalog-filters.spec.ts), [catalog-business-filters.spec.ts](../../tests/ui/catalog-business-filters.spec.ts), [product-catalog.test.ts](../../tests/integration/product-catalog.test.ts) |
| FE-03 | PRD-AC-18/20/21/23/32/45: đơn vị, quy đổi, nhóm, tạo nhanh, trọng lượng, ảnh và dữ liệu riêng | Đạt hồi quy phần đã bật | [receiving.spec.ts](../../tests/e2e/receiving.spec.ts): tạo nhanh nhóm/thương hiệu/vị trí, kg, HH21 ảnh riêng/PDF, HH23 quy đổi 2 × 6 chai; [group-shared-edit.spec.ts](../../tests/e2e/group-shared-edit.spec.ts); [catalog-settings-http.test.ts](../../tests/integration/catalog-settings-http.test.ts): AC32 và quy đổi; [local-pos-source.test.ts](../../tests/integration/local-pos-source.test.ts): bán theo hệ số và giá lưu |

E2E dùng database riêng hậu tố `_test`, riêng ảnh/PDF dùng bucket thử và Keycloak local; đã dọn cả database/bucket. Còn nghiệm thu chủ shop, cột dự báo và kiểm bán thật/website. Số cột thực tế theo quyết định loại bỏ Kênh bán và phạm vi đã bật, không theo bản đặc tả cũ. Không đổi Schedule.

## 3. Chi tiết, thẻ kho và dự báo — FT-PROD-005/006/009

- [x] **HH30** — Chi tiết nội tuyến: chỉ một SKU mở mỗi lúc, có tab Thông tin, Mô tả/ghi chú, Thẻ kho, Tồn kho và Hàng hóa cùng loại khi có biến thể. **Một phần:** đã kiểm thuộc tính, barcode, giá đã lưu, ghi chú, định mức, tồn theo SKU và mở phiếu nhập từ Thẻ kho. Đã kiểm lại điều hướng bằng bàn phím, chỉ mở một SKU và trạng thái tải/lỗi/thử lại; phần dự báo và những thao tác phụ thuộc luồng chưa bật vẫn mở. **Đạt, đối chiếu 27/12/2026:** liên kết vận đơn giao và hoàn từ Thẻ kho đã có test; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH31** — Xem và sửa mô tả, ghi chú đặt hàng và ghi chú hóa đơn theo SKU. Đã kiểm mở đúng phần ghi chú, lưu SKU A1 giữ nguyên A2, tải lại vẫn thấy nội dung, lỗi lưu giữ nháp và API chặn người thiếu quyền. Bản sao để trống ba trường.
- [x] **HH32** — **Đã kiểm chứng phần tồn và định mức.** Tab Tồn kho hiện tồn thực tế, đơn vị cơ bản, hai định mức và trạng thái theo SKU. E2E nhập 5 thỏi cho A1, sửa định mức A1 thành 4–4 và lọc Vượt định mức chỉ ra A1. A2 vẫn tồn 0 và dùng định mức mặc định. Đã kiểm giá vốn bình quân chỉ Admin, giữ nguyên giá 0 và chưa có dữ liệu; Đã nối Khách đặt vào tab Tồn kho theo quyền; dự báo vẫn chưa có nguồn đủ. Chủ shop đã nghiệm thu phần giá vốn trên local ngày 17/12/2026. **Đạt, đối chiếu 27/12/2026:** dự báo và Khách đặt trong tab Tồn kho đã có test; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH33** — **Đã kiểm chứng phần phiếu nhập.** Hiện mã phiếu, loại, thời gian, lượng, tồn trước/sau và nhà cung cấp trong 100 biến động gần nhất theo SKU. Đã kiểm giới hạn, thứ tự khi trùng thời điểm và lịch sử riêng của A1/A2. Đã kiểm đọc thêm các loại biến động đã ghi và giá vốn lịch sử chỉ Admin, đồng nhất với xuất Thẻ kho. Chủ shop đã nghiệm thu phạm vi local ngày 17/12/2026. Đã nối phiếu kiểm đã cân bằng theo quyền đọc từng phiếu. Chặng 33 thêm nguồn hóa đơn/trả tại quầy có bằng chứng kho và tiền, chỉ Admin trên fixture; UI và file xuất dùng cùng quyền. Các chứng từ chưa tích hợp và nghiệp vụ điều chỉnh giá vốn lượng 0 chưa được duyệt vẫn mở. **Đạt, đối chiếu 27/12/2026:** biến động giao hàng và hoàn hàng mở đúng chứng từ theo quyền; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH34** — **Chủ shop đã nghiệm thu phần mở chứng từ và xuất Excel/CSV trên bản local ngày 16/12/2026.** Tab và hộp thoại Thẻ kho dùng cùng luồng xuất đúng SKU, toàn bộ lịch sử tới 50.000 dòng từ chặng 148 (bản nghiệm thu ngày 16/12 chỉ xuất 100 giao dịch mới nhất); bỏ mã phiếu và đối tác ngoài quyền. Có audit và từ chối Thẻ kho rỗng. Thẻ kho đa nguồn/giá vốn vẫn thuộc BE-11/FE-10.
- [x] **HH35** — Tab Hàng hóa cùng loại có mã, tên, giá, tồn và Khách đặt của SKU con. **Một phần đã kiểm chứng:** xem SKU đang mở và các SKU cùng nhóm đang hoạt động, kể cả khi bảng chính lọc còn một mã. Có mã, tên, giá đã lưu, tồn từng SKU và tổng theo đơn vị cơ bản. Tách riêng số SKU chưa gán đơn vị. Đã kiểm cột Khách đặt theo từng SKU con trên nguồn Phiếu đặt local; đã kiểm phần chuyển hóa đơn tại quầy trên fixture; chưa nối Origin/giao hàng. **Đạt, đối chiếu 27/12/2026:** Khách đặt theo từng SKU con gồm cả đơn website; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH36** — Dự kiến hết hàng từ lượng bán ròng 30 ngày lịch đã kết thúc, kèm lọc preset/khoảng ngày. **Đã kiểm phần tính 30 ngày lịch, giờ Việt Nam và bộ đọc POS tiền mặt nội bộ. Chưa bật trên giao diện vì nguồn Sales/Return chưa đủ độ phủ.** Công thức ở §17.5. **Đạt, đối chiếu 27/12/2026:** dự báo đã bật trên giao diện khi đủ dữ liệu; thiếu lịch sử thì không đoán; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.

### Chặng 148 · BE-11 / FE-10 — Thẻ kho (23/12/2026)

Kiểm thử trên máy local với dữ liệu tổng hợp, chưa nghiệm thu chủ shop. UI giữ 100 biến động; xuất đủ lịch sử SKU tối đa 50.000 dòng, quá giới hạn trả 422 EXPORT_ROW_LIMIT, không sinh file hoặc audit thành công. Không thay đổi cờ phát hành.

| Mã | Tiêu chí | Kết quả local | Bằng chứng |
|---|---|---|---|
| BE-11 | PRD-AC-11/12: đúng SKU và thứ tự, mở chứng từ theo quyền, giá vốn Admin, XLSX/CSV đầy đủ; BOM, chống công thức và audit | Đạt phần xuất/đọc đang bật; chưa có điều chỉnh giá vốn độc lập | [receipt-history-http.test.ts](../../tests/integration/receipt-history-http.test.ts): 6/6, gồm 101 dòng, đúng ngưỡng 50.000, vượt ngưỡng, Staff và nguồn chứng từ; [local-pos-source.test.ts](../../tests/integration/local-pos-source.test.ts) |
| FE-10 | PRD-AC-06/11/12: một SKU mở, giữ 100 dòng UI, tải hai format và quyền | Đạt phần đã bật trên bản thử | [product-details-workflow.spec.ts](../../tests/ui/product-details-workflow.spec.ts), [stock-ledger-receipt.spec.ts](../../tests/ui/stock-ledger-receipt.spec.ts), [stock-ledger-export.spec.ts](../../tests/e2e/stock-ledger-export.spec.ts) đạt trên DB thử riêng |

Sinh OpenAPI client, lint, typecheck, build và diff check đạt. Còn dự báo hết hàng (BE-21), quyết định điều chỉnh giá vốn độc lập và kiểm trên môi trường phát hành; không đóng BE-11/FE-10 chỉ vì hồi quy local đạt. Không ghi trạng thái nghiệm thu vào Schedule.

## 4. Thao tác hàng hóa theo [ADR 0011](../adr/0011-product-deferred-actions.md) — FT-PROD-010

- [x] **HH37** — Đã nghiệm thu local ngày 16/12/2026: Admin kiểm điều kiện và nhập lại đúng mã để xóa từng SKU. Chặn tồn khác 0, mọi dòng chứng từ không theo trạng thái và SKU có lịch sử kho. Ghi snapshot trước xóa, dọn ảnh qua worker và chỉ dọn Product khi hết SKU. Production vẫn tắt.
- [x] **HH38** — Đã triển khai và kiểm local: ngừng hoặc mở bán lại một SKU/cả nhóm, xem trước danh sách thực tế, kiểm quyền và audit từng SKU; giữ nguyên tồn, giá vốn và chứng từ. Phiếu nhập mới vẫn chọn được SKU ngừng với cảnh báo, phiếu nhập đang mở vẫn xử lý được. Đã chốt phần local ở giai đoạn 1. Đã kiểm chặn mở Phiếu đặt với SKU ngừng, Kiểm kho vẫn chọn được và POS nội bộ chặn xuất bán. Đã kiểm chuyển Phiếu đặt tiền mặt trên fixture và phép tính tồn khả dụng theo trạng thái SKU. Đã kiểm SKU ngừng không bán mới/không đưa vào tồn web, nhưng trả từ hóa đơn gốc vẫn ghi kho và phiếu chi trên fixture. Website, POS thực và các luồng trả khác chưa nối. Production tắt. **Đạt, đối chiếu 27/12/2026:** nhãn ngừng bán có ở phiếu đặt, đơn giao, nhập, trả nhập và kiểm kho; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH39** — Đã nghiệm thu local ngày 16/12/2026: chỉ thực hiện cho SKU đã chọn trên trang hiện tại, tối đa 100 SKU một lượt. Có xem trước, xác nhận, đếm đã đổi/bỏ qua, audit và giao dịch toàn vẹn. Production tắt. Không xóa hàng loạt; in tem vẫn hoãn.
- [x] **HH40** — Đã nghiệm thu local ngày 16/12/2026: xuất XLSX/CSV qua Common Export theo [ADR 0012](../adr/0012-export-and-print.md): toàn bộ SKU khớp bộ lọc, cột đã lưu theo tài khoản và quyền, audit, giới hạn 50.000 SKU. Chưa bật production; hoãn nhập Excel.

Liên kết kênh bán, âm lịch, tích điểm, nhãn hàng, đa kho và quản lý lô/HSD nằm ngoài phạm vi màn này. Chỉ Inventory được ghi biến động tồn.

### Chặng 148 · BE-42 / FE-40 — Ngừng/Kích hoạt, Xóa, Xuất (23/12/2026)

Hồi quy trên database thử, không bật cờ production. [ADR 0011](../adr/0011-product-deferred-actions.md) thay phần PRD-AC-53 cũ: mở Xóa có điều kiện, Ngừng/Kích hoạt và Xuất; In tem và Import vẫn hoãn.

| Mã | Tiêu chí | Kết quả local | Bằng chứng |
|---|---|---|---|
| BE-42 | SKU ngừng không bán mới, vẫn nhập/kiểm kho; xóa SKU có chứng từ nháp trả 409; tới 100 SKU/lần, lỗi rollback; xuất theo bộ lọc và quyền, không cắt quá 50.000 | Đạt phần local/thử | [catalog-settings-http.test.ts](../../tests/integration/catalog-settings-http.test.ts): HH37–40, quyền, giới hạn, rollback và audit; [stocktake-drafts.test.ts](../../tests/integration/stocktake-drafts.test.ts): SKU ngừng; [local-pos-source.test.ts](../../tests/integration/local-pos-source.test.ts), [booking-demand.test.ts](../../tests/integration/booking-demand.test.ts): chặn bán SKU ngừng |
| FE-40 | PRD-AC-53 theo ADR 0011: xác nhận từng SKU/nhóm/hàng loạt; lý do chặn xóa; xuất XLSX/CSV đủ trang | Đạt phần local/thử | [product-business-status.spec.ts](../../tests/e2e/product-business-status.spec.ts), [product-bulk-status.spec.ts](../../tests/e2e/product-bulk-status.spec.ts), [product-delete.spec.ts](../../tests/e2e/product-delete.spec.ts), [product-export.spec.ts](../../tests/e2e/product-export.spec.ts) 4/4 trên DB riêng |

Không sửa hành vi đã đạt hồi quy. Chưa kiểm trên website/Origin và bán, trả trên môi trường thật; không đóng BE-42/FE-40 và không đánh dấu nghiệm thu. Điều kiện phát hành vẫn theo ADR.

## 5. Nghiệm thu màn

- [x] **HH41** — Đã kiểm quyền trên [29 API nghiệp vụ](../../tests/integration/rbac.test.ts#L97), gồm Origin, giới hạn trường, thu hồi trong phiên và phiếu được giao. [Chuyển vai trò cũ](../../tests/integration/account-permissions.test.ts), audit, chống trùng, đồng thời, rollback và sinh lại client đạt cho các luồng đang bật. Kiểm lại khi mở nghiệp vụ mới.
- [x] **HH42** — [Ba ca thiếu và thu hồi quyền](../../tests/ui/permissions.spec.ts) đã đạt. Chặng 23 bổ sung kiểm quyền giá vốn/Thẻ kho, phạm vi chứng từ và thao tác bàn phím/mobile; chủ shop đã nghiệm thu phần local ngày 17/12/2026. Đã bổ sung kiểm chi tiết SKU, quyền chứng từ và bàn phím/màn hẹp. Còn đối chiếu đầy đủ AC/TC của các luồng chưa bật. Kiểm tải/rỗng/lỗi/thành công/thiếu quyền, bàn phím, focus và bố cục desktop/mobile. Chạy các AC/TC tương ứng với chức năng được bật. Các mục hoãn phải ở trạng thái an toàn trên UI và API. **Đạt, đối chiếu 27/12/2026:** quyền xem Thẻ kho, giá vốn, bàn phím và màn hẹp đã kiểm; phần thu hồi quyền trên Thẻ kho còn thêm một lần bấm tay ở chặng 166; xem [ma trận](stage-150-acceptance-matrix.md#mười-mục-hàng-hóa-vẫn-mở). Các câu “chưa nối”, “còn chờ” phía trước là ghi chép cũ.
- [x] **HH43** — [Hồi quy chặng 33–34](../archive/stages-01-34/hang-hoa-acceptance-readiness.md) ngày 17/12/2026 đạt **275/275 ca** trên bản thử, gồm 178 ca đơn vị và tích hợp, 95 ca giao diện Chromium và 2 ca đầu cuối. Đã kiểm quyền và CSV qua API. Các bước sinh client OpenAPI, lint, kiểm tra kiểu, build và kiểm diff đều đạt. Đã chốt phạm vi Danh sách hàng hóa giai đoạn 1 trên bản thử. [Kết quả chặng 13](../archive/stages-01-34/stage-13-verification.md) giữ để đối chiếu.
- [ ] **HH44** — Chủ shop đã xác nhận PM-06 cho FS-01–07. Bản `af59cd3` đạt unit 21/21, integration 78/78, UI 76/76 và E2E 8/8 trên môi trường thử. Chặng 24 đã thử migration 018 lên/xuống/lên, sao lưu và phục hồi PostgreSQL thử có đối chiếu API. Đã nghiệm thu phần hồi quy/khôi phục local ngày 17/12/2026. Đã kiểm khôi phục PDF thật và DB riêng, đối chiếu SHA-256 và quyền tải qua kho tương thích S3 giả lập. Đã diễn tập PITR cục bộ riêng đến mốc chỉ định. Đã diễn tập lại với migration 023, phục hồi liên kết Phiếu đặt–hóa đơn, biến động bán/trả, phiếu thu/chi và PDF. Còn phát hành, staging, PITR theo cấu hình thật và kho đối tượng thật.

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
