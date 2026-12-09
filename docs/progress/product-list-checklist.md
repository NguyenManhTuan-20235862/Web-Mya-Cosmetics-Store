# Danh sách hàng hóa — Checklist triển khai

**Phạm vi:** `SCR-PRODUCT-001` của Store. **Mốc 09/12/2026:** luồng đơn vị cơ bản đã chạy local. **HH18** đã qua test PostgreSQL. Đợt tiếp theo gồm **HH02–HH03** và phần lõi **HH12**. Nguồn: [Đặc tả màn](../../docs-spec/02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), [Baseline hệ thống](../../docs-spec/08-system-review/System_Functional_Baseline_v1.0.md), [Ca kiểm thử](../../docs-spec/06-testing/hang-hoa/danh-sach-hang-hoa/product-ac-tc.md).

**Cập nhật gọn:** giữ ID, sửa đúng dòng đổi trạng thái. Báo trong chat theo mẫu `HH18 · Đang làm · Agent A` hoặc `HH18 · Xong · test liên quan đạt`. Chỉ tích khi đã triển khai và kiểm chứng. **Một phần** là đã có một phần chạy thật. **Mẫu** là mới có bản xem thử. Các mục **Chờ** hoặc **Hoãn** giữ nguyên đến khi có quyết định hoặc nguồn dữ liệu.

## 1. Danh sách, tìm kiếm và bộ lọc — FT-PROD-001–003

- [x] **HH01** — Mở danh sách dữ liệu thật. Có bảng, thanh thao tác, bộ lọc, trạng thái tải/rỗng/lỗi và nút thử lại.
- [ ] **HH02** — Hiển thị hàng đơn và Product cha/SKU con. Bung con riêng với mở chi tiết, mặc định sắp hàng mới trước.
- [ ] **HH03** — Phân trang theo Product cha, mặc định 20, chọn 10/20/50/100. SKU con không chiếm dòng. Chốt bộ đếm mã hàng và khi nào đặt lại trang. **Một phần:** hiện phân trang trên tối đa 100 SKU API trả.
- [x] **HH04** — Tìm một phần mã SKU hoặc tên qua API thật.
- [ ] **HH05** — Tìm barcode và tên tiếng Việt không dấu. Khi SKU khớp, hiện cha và bung đúng con.
- [ ] **HH06** — Tìm nâng cao theo mã/tên và ghi chú/mô tả đặt hàng. Hai điều kiện cùng khớp một SKU. **Mẫu**.
- [ ] **HH07** — Bộ lọc nhóm cha/con, thuộc tính, NCC, thương hiệu, vị trí và loại hàng. OR trong một nhóm, AND giữa nhóm trên cùng SKU. Chốt số đếm trên cây nhóm và cách chọn tất cả. **Mẫu / chờ dữ liệu danh mục**.
- [ ] **HH08** — Lọc tồn theo còn/hết, dưới/vượt định mức và khoảng tùy chỉnh. Kiểm biên âm/0/min/max và liên kết KPI Dashboard `0 < tồn ≤ min`. **Một phần:** có còn/hết. Khoảng tùy chỉnh còn chờ.
- [ ] **HH09** — Lọc ngày tạo theo preset và khoảng dương lịch. Chốt múi giờ và biên ngày. **Mẫu**. Bộ lọc dự kiến hết hàng ở **HH36**.
- [ ] **HH10** — Lọc Tất cả/Đang/Ngừng kinh doanh, mặc định Đang kinh doanh. Lọc Bán trực tiếp khi chốt cờ theo SKU/đơn vị và nguồn bán. **Một phần:** API mặc định lấy SKU hoạt động.
- [ ] **HH11** — Tổng hợp toàn bộ kết quả khớp, không đếm trùng cha/con. Nhóm số lượng theo đơn vị tương thích. Giá cha hiển thị khoảng thấp–cao khi SKU khác giá. **Một phần:** tổng tồn theo đơn vị trên tập đã tải. Chờ nguồn Khách đặt và quy tắc tập giá khi lọc.
- [ ] **HH12** — Cấu hình 16 cột theo tài khoản, giữ ít nhất một cột. Chốt mặc định, thứ tự và tương tác cột.
- [ ] **HH13** — Đánh dấu sao và lọc sao theo tài khoản, giữ sau tải lại. Chốt phạm vi sao cha/con. **Mẫu**.
- [ ] **HH14** — Chọn nhiều qua các trang, xóa vùng chọn khi đổi bộ lọc. Hiện trạng thái chọn một phần. Chốt phạm vi chọn cha/con. **Mẫu**.

## 2. Đơn vị, hàng đơn, biến thể và chỉnh sửa — FT-PROD-004/007/008

- [x] **HH15** — Quản trị viên tạo, đổi tên và xóa đơn vị chưa dùng trong Thiết lập. SKU mới chọn đơn vị cơ bản bắt buộc.
- [x] **HH16** — Hiển thị số tồn nguyên kèm đơn vị trên danh sách và chi tiết. SKU chưa gán vẫn hiện số tồn.
- [x] **HH17** — Quản trị viên lọc và gán đơn vị cho SKU cũ đang hoạt động. Giữ ID, mã, tồn và chứng từ.
- [x] **HH18** — Bộ lọc **Chưa gán đơn vị** của quản trị viên gồm SKU ngừng kinh doanh còn tồn. Danh sách mặc định, quyền nhân viên kho và bộ chọn nhập hàng giữ phạm vi hiện hành. Test PostgreSQL đạt.
- [x] **HH19** — Tạo SKU đơn từ mã nhập tay, tên và đơn vị, tồn đầu 0. Chặn trùng mã và đơn vị không hợp lệ.
- [ ] **HH20** — Hoàn thiện tab Thông tin: barcode tùy chọn, nhóm, thương hiệu, NCC, vị trí, loại hàng, trọng lượng g/kg và Bán trực tiếp. Dùng danh mục chung, tạo nhanh nhóm/thương hiệu/vị trí theo quyền và phần đã chốt. Chốt trường bắt buộc, nguồn quan hệ và các thao tác tạo nhanh còn mở.
- [ ] **HH21** — Ảnh tối đa 5, mỗi ảnh ≤ 2 MB. Chốt định dạng, ảnh chính và xử lý lỗi lưu ảnh. Giá bán ≥ 0. Định mức mặc định 5/999.999.999, kiểm min ≤ max. Nối bảng giá theo hợp đồng Pricing.
- [ ] **HH22** — Sinh mã tự động và chặn trùng mã/barcode khi lưu đồng thời. Chốt định dạng mã tự sinh và nhận diện barcode theo đơn vị.
- [ ] **HH23** — Đơn vị lốc/thùng theo từng SKU, hệ số dương, dùng chung tồn, giá gợi ý sửa được và bảo toàn hệ số lịch sử. **Chờ hợp đồng** mã nhận diện, giới hạn và quy đổi xuyên chứng từ.
- [ ] **HH24** — Chọn thuộc tính, nhập giá trị và sinh bảng tổ hợp. Mỗi tổ hợp vật lý một SKU. Cho bỏ tổ hợp chưa lưu và chặn trùng. Chốt giới hạn, giữ dữ liệu khi sinh lại và lưu nhiều SKU nguyên tử.
- [ ] **HH25** — Chỉnh sửa SKU, gồm đổi mã hợp lệ giữ ID/lịch sử. Áp dụng cho cả nhóm chỉ dùng whitelist đã duyệt. **Chờ** quyền, phạm vi đích, xung đột và rollback của thao tác cả nhóm.
- [ ] **HH26** — Thêm hàng cùng loại vào Product gốc. Dùng mã mới, barcode trống, tồn 0. Khóa trùng tổ hợp và chốt trường được điền sẵn.
- [ ] **HH27** — Sao chép hàng đơn hoặc nhóm thành Product mới. Tạo mã và SKU mới, giữ tồn đầu 0. Chốt kế thừa ảnh, đơn vị, bảng giá, định mức và lưu nguyên tử.
- [ ] **HH28** — Hoàn thiện Bỏ qua/Lưu/Lưu & Tạo thêm/Lưu & Thêm cùng loại. Hỏi khi rời form có thay đổi. Chỉ đóng hoặc mở form tiếp sau khi lưu thành công. **Một phần:** lưu cơ bản và giữ form khi lỗi đã có.
- [ ] **HH29** — Dùng chung form tạo SKU đơn với Lập phiếu kiểm kho. Khi tạo từ kiểm kho, thêm SKU vào phiếu và để trống số thực tế. **Chờ** luồng Kiểm kho, nhánh nhiều biến thể giữ Pending.

## 3. Chi tiết, thẻ kho và dự báo — FT-PROD-005/006/009

- [ ] **HH30** — Chi tiết nội tuyến: chỉ một SKU mở mỗi lúc, bổ sung đủ tab Thông tin, Mô tả/ghi chú, Thẻ kho, Tồn kho và Hàng hóa cùng loại khi có biến thể. **Một phần:** đã mở chi tiết SKU, chưa có quan hệ cha/con và tab cùng loại.
- [ ] **HH31** — Xem và sửa mô tả/ghi chú, mở form đúng tab. Chốt trường Product/SKU, mẫu ghi chú hóa đơn/đặt hàng, định dạng, an toàn nội dung và quyền.
- [ ] **HH32** — Tab Tồn kho lấy dữ liệu Inventory theo SKU trong một kho, gồm tồn, định mức, trạng thái và giá vốn theo quyền. **Một phần:** đã có số tồn cơ bản. Khách đặt, dự báo và giá vốn cần nguồn.
- [ ] **HH33** — Thẻ kho có chứng từ, loại, thời gian, lượng, tồn cuối, đối tác và biến động giá vốn kể cả lượng 0. **Một phần:** API hiện chỉ có bản ghi số lượng nhập và số trước/sau.
- [ ] **HH34** — Mở đúng chứng từ từ Thẻ kho khi có quyền. Xuất Excel/CSV qua Common Export. **Chờ** phạm vi, mẫu/cột, mã hóa, quyền và xử lý lỗi.
- [ ] **HH35** — Tab Hàng hóa cùng loại có mã, tên, giá, tồn và Khách đặt của SKU con. Tổng hợp theo đơn vị tương thích.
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
- [ ] **HH43** — Chạy lint, kiểm tra kiểu, build, test đơn vị, PostgreSQL cô lập, UI và E2E phù hợp trên bản ghép. Đối chiếu tác động tới luồng tạo SKU → nhập → thẻ kho → PDF.
- [ ] **HH44** — Chủ shop nghiệm thu phạm vi phát hành. Rà diff, migration, sao lưu/khôi phục và ghi rõ các điểm còn mở trước khi kết luận deploy.

**Bằng chứng đợt đơn vị cơ bản:** migration, lint, kiểm tra kiểu và build đạt, 5 test đơn vị, 8 test PostgreSQL và 15 ca UI liên quan đạt. Đã xác minh đăng nhập và mở màn local. E2E đầy đủ và nghiệm thu chủ shop còn mở.
