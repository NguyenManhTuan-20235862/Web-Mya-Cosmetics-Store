# 152.3 — Ma trận AC/TC khách, đơn hàng, giao hàng, trả hàng bán và sổ quỹ

Baseline fd47bde; bằng chứng test hiện hành, chưa phải biên bản nghiệm thu. Đạt chỉ cho điều kiện có ca kiểm tương ứng; Chưa đạt là thiếu chức năng hoặc thiếu kiểm chứng riêng toàn bộ điều kiện. Không dùng preview/mock để xác nhận ghi thật. Không bật production. Các mã BE-13/FE-11, BE-35/FE-32, BE-14/FE-12, BE-15/FE-13, BE-16/FE-14, BE-37/FE-34, BE-17/FE-15, BE-18/FE-16, TEST-05 cần đối chiếu toàn bộ bảng.

152.2 COD thiếu, loại thu chi/xuất, liên kết thiết lập, VietQR và Staff giảm giá đặt hàng được triển khai riêng; kiểm lại trên stack cuối. DATA-01, website, máy in thật, production và RET-002 ngoài phạm vi theo plan 152.

## customer-ac-tc.md

[Nguồn](../../docs-spec/06-testing/khach-hang/customer-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| CUS-AC001 / CUS-TC001 | Đạt | `tests/integration/customer-directory-http.test.ts` — CUS-AC001 defaults to newest 20 active customers and counts the entire matching set; `tests/ui/customer-directory.spec.ts` — authorized Staff can filter, recover from error, page and open a private profile inline (initial/reset active). |
| CUS-AC002 / CUS-TC002 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Đã chọn dòng trang 1; Qua trang 2, đổi lọc; Giữ khi qua trang, xóa khi đổi lọc. |
| CUS-AC003 / CUS-TC003 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hai dòng khách; Mở lần lượt; Chỉ một inline, mặc định Thông tin. |
| CUS-AC004 / CUS-TC004 | Đạt | `tests/ui/customer-directory.spec.ts` — authorized Staff can filter, recover from error, page and open a private profile inline; API `customer-directory-http.test.ts` — finds Vietnamese names and codes, treats wildcard characters as literal, and paginates results. |
| CUS-AC005 / CUS-TC005 | Đạt | `tests/integration/customer-directory-http.test.ts` — finds Vietnamese names and codes, treats wildcard characters as literal, and paginates results; denies ungranted Staff, hides contact from reads and predicates, and applies permission changes without login (secondary phone after explicit grant). |
| CUS-AC006 / CUS-TC006 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC007 / CUS-TC007 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Khách tạo bởi nhân viên inactive; Lọc người tạo; Tìm được lịch sử. |
| CUS-AC008 / CUS-TC008 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Khách chưa khai giới tính; Chọn Tất cả rồi Nam; Có trong tất cả, không trong Nam. |
| CUS-AC009 / CUS-TC009 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC010 / CUS-TC010 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Khách có 2 địa chỉ cùng tỉnh; Lọc khu vực; Không nhân đôi khách/tổng. |
| CUS-AC011 / CUS-TC011 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hai tài khoản; Lưu cột ở A; B không đổi; tối thiểu 1 cột hợp quyền. |
| CUS-AC012 / CUS-TC012 | Đạt | `tests/integration/customer-directory-http.test.ts` — denies ungranted Staff, hides contact from reads and predicates, and applies permission changes without login; stores versioned Admin-only required fields, enforces them atomically, and exports only allowed columns |
| CUS-AC013 / CUS-TC013 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tên rỗng/mã trùng; Lưu; Không tạo khách. |
| CUS-AC014 / CUS-TC014 | Đạt | `tests/integration/customer-directory-http.test.ts` — creates transactional KH codes, retries by request, warns without leaking the matching customer, and preserves immutable identity |
| CUS-AC015 / CUS-TC015 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Mã trống, tên hợp lệ; Lưu; Mã unique, ID mới, active, nợ 0. |
| CUS-AC016 / CUS-TC016 | Đạt | `tests/integration/customer-directory-http.test.ts` — stores versioned Admin-only required fields, enforces them atomically, and exports only allowed columns (primaryPhone 0922000099 round trip). |
| CUS-AC017 / CUS-TC017 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Email sai hoặc sinh nhật tương lai; Lưu; Báo lỗi, không ghi. |
| CUS-AC018 / CUS-TC018 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC019 / CUS-TC019 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Form đã chỉnh; Đóng và chọn tiếp tục sửa; Giữ dữ liệu. |
| CUS-AC020 / CUS-TC020 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC021 / CUS-TC021 | Đạt | `tests/integration/customer-directory-http.test.ts` — isolates addresses by customer, preserves the only default under competing changes, and versions status |
| CUS-AC022 / CUS-TC022 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Địa chỉ không đủ giao; Tạo vận đơn; Không giao bằng dữ liệu thiếu. |
| CUS-AC023 / CUS-TC023 | Chưa đạt | `tests/e2e/booking-demand.spec.ts` — booking retains customer and shipping details after the live profile changes; chưa kiểm riêng snapshot vận đơn khi sửa địa chỉ hồ sơ. |
| CUS-AC024 / CUS-TC024 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC025 / CUS-TC025 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC026 / CUS-TC026 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC027 / CUS-TC027 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC028 / CUS-TC028 | Đạt | `tests/integration/customer-debt.test.ts` — preserves signed running history before the visible date range, and lets inactive customers pay existing debt |
| CUS-AC029 / CUS-TC029 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Ledger nhiều loại; Chỉ lọc Thanh toán; Dư lịch sử giữ nguyên. |
| CUS-AC030 / CUS-TC030 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| CUS-AC031 / CUS-TC031 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| CUS-AC032 / CUS-TC032 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| CUS-AC033 / CUS-TC033 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| CUS-AC034 / CUS-TC034 | Chưa đạt | `tests/integration/customer-delivery-debt.test.ts` — records booking deposit application and release once, and cancels full debt before pickup; còn thiếu chứng minh toàn bộ điều kiện. |
| CUS-AC035 / CUS-TC035 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tạo phiếu thu và in; Hủy cửa sổ in; Phiếu thu đã ghi vẫn tồn tại. |
| CUS-AC036 / CUS-TC036 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| CUS-AC037 / CUS-TC037 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Nợ 1 triệu; Điều chỉnh target 800k có lý do; Delta -200k, nợ chi tiết hóa đơn không đổi. |
| CUS-AC038 / CUS-TC038 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Điều chỉnh không có lý do hoặc thiếu quyền; Submit; Chặn ghi. |
| CUS-AC039 / CUS-TC039 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Điều chỉnh không tiền thực tế; Xem Sổ quỹ/Dashboard/kho; Không có phiếu tiền/doanh thu/biến động tồn. |
| CUS-AC040 / CUS-TC040 | Chưa đạt | `tests/integration/customer-debt.test.ts` — preserves signed running history before the visible date range, and lets inactive customers pay existing debt; còn thiếu chứng minh toàn bộ điều kiện. |
| CUS-AC041 / CUS-TC041 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Khách inactive; Kích hoạt theo quyền; Cho sử dụng mới; lịch sử giữ. |
| CUS-AC042 / CUS-TC042 | Hoãn | ADR 0018: không xóa vật lý lịch sử. |
| CUS-AC043 / CUS-TC043 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC044 / CUS-TC044 | Chưa đạt | Thiếu chức năng — `Customers.tsx / customer-directory HTTP`: chưa có truy vấn tìm hóa đơn/phạm vi nợ, ảnh khách, thêm nhanh từ POS, doanh số theo kỳ đủ nguồn hoặc luồng import khách. |
| CUS-AC045 / CUS-TC045 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chọn 2 khách trong 2 trang; Xuất file; Chỉ 2 khách hợp quyền, không CCCD mặc định. |
| CUS-AC046 / CUS-TC046 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Không chọn dòng; Xuất file; Toàn bộ phạm vi lọc hợp quyền. |
| CUS-AC047 / CUS-TC047 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Màn khách hàng/giá/POS; Kiểm tra nhóm; Không trường, cột, lọc, tạo nhóm hoặc scope giá theo nhóm. |
| CUS-AC048 / CUS-TC048 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Màn nợ khách; Kiểm tra thao tác; Không Chiết khấu thanh toán hay Tạo QR; Thanh toán/Điều chỉnh còn. |
| CUS-AC049 / CUS-TC049 | Đạt | `tests/integration/customer-debt.test.ts` — serializes competing collections and protects return offset after receipt allocation |
| CUS-AC050 / CUS-TC050 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Khách lẻ không định danh; Bán thiếu tiền; Không cấp công nợ; không tạo hồ sơ giả. |

## booking-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/dat-hang/booking-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-BOOK-01 / TC-BOOK-01 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: bộ lọc thực chỉ q/status/from/to; thiếu mặc định tháng, người bán/lọc phương thức và trường tìm nâng cao theo AC. |
| AC-BOOK-02 / TC-BOOK-02 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phân trang; Chọn 10/50/100; Đổi kích thước, không nhân bản bản ghi.; Đặc tả. |
| AC-BOOK-03 / TC-BOOK-03 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao cá nhân, lựa chọn dòng, tùy biến cột hoặc API xuất phiếu. |
| AC-BOOK-04 / TC-BOOK-04 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao cá nhân, lựa chọn dòng, tùy biến cột hoặc API xuất phiếu. |
| AC-BOOK-05 / TC-BOOK-05 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Inline; Mở phiếu A rồi B; A đóng; B mở, không đổi selection.; Đặc tả. |
| AC-BOOK-06 / TC-BOOK-06 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao cá nhân, lựa chọn dòng, tùy biến cột hoặc API xuất phiếu. |
| AC-BOOK-07 / TC-BOOK-07 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Lọc trạng thái; Chọn nhiều rồi bỏ tất cả; OR trong nhóm; bỏ hết không giới hạn; danh mục đầy đủ còn blocked.; Phụ thuộc. |
| AC-BOOK-08 / TC-BOOK-08 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Lọc ngày; Ngày tạo khác ngày đặt; Lọc theo ngày đặt, không lấy ngày tạo.; Đặc tả. |
| AC-BOOK-09 / TC-BOOK-09 | Hoãn | 153.1 DEC-PND-006: người bán và nhân viên lịch sử. |
| AC-BOOK-10 / TC-BOOK-10 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: bộ lọc thực chỉ q/status/from/to; thiếu mặc định tháng, người bán/lọc phương thức và trường tìm nâng cao theo AC. |
| AC-BOOK-11 / TC-BOOK-11 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tìm nhanh; Nhập một phần mã; Trả đúng phiếu theo mã.; Đặc tả. |
| AC-BOOK-12 / TC-BOOK-12 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: bộ lọc thực chỉ q/status/from/to; thiếu mặc định tháng, người bán/lọc phương thức và trường tìm nâng cao theo AC. |
| AC-BOOK-13 / TC-BOOK-13 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: bộ lọc thực chỉ q/status/from/to; thiếu mặc định tháng, người bán/lọc phương thức và trường tìm nâng cao theo AC. |
| AC-BOOK-14 / TC-BOOK-14 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Empty/error; Không có kết quả hoặc API lỗi; Phân biệt rỗng và lỗi; không hiện dữ liệu giả.; Đặc tả. |
| AC-BOOK-15 / TC-BOOK-15 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chi tiết; Mở phiếu có lịch sử; Đúng hai tab của Đặt hàng; không có chi nhánh/kênh.; Đặc tả. |
| AC-BOOK-16 / TC-BOOK-16 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Quyền; Người không quyền gọi API xem/sửa/xuất; Bị từ chối, không lộ dữ liệu; RBAC chi tiết Pending.; Phụ thuộc. |
| AC-BOOK-17 / TC-BOOK-17 | Chưa đạt | `tests/ui/booking-editor.spec.ts` — Sửa số lượng và ghi chú, gửi lại đúng nội dung nếu chưa xác nhận được kết quả; `tests/integration/booking-demand.test.ts` — versions edits, preserves the saved price, and changes demand without touching on-hand; cần assert audit ghi chú. |
| AC-BOOK-18 / TC-BOOK-18 | Đạt | `tests/integration/booking-demand.test.ts` — versions edits, preserves the saved price, and changes demand without touching on-hand |
| AC-BOOK-19 / TC-BOOK-19 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tổng mẫu; 2×68000 và 3×67000; giảm 10%; 337000; giảm 33700; phải trả 303300.; Đặc tả. |
| AC-BOOK-20 / TC-BOOK-20 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Trạng thái độc lập; Phiếu tạm có tiền thực nhận đủ; Không tự đổi Hoàn thành.; Đặc tả. |
| AC-BOOK-21 / TC-BOOK-21 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Lịch sử thanh toán; Có phiếu thu liên kết; Hiện mã, thời gian, người tạo, phương thức, trạng thái, tiền; chỉ đọc.; Đặc tả. |
| AC-BOOK-22 / TC-BOOK-22 | Đạt | `tests/integration/booking-demand.test.ts` — versions edits, preserves the saved price, and changes demand without touching on-hand |
| AC-BOOK-23 / TC-BOOK-23 | Đạt | `tests/integration/booking-demand.test.ts` — uses only open demand, preserves exact units and never writes inventory, with owner scope and stable retries |
| AC-BOOK-24 / TC-BOOK-24 | Chưa đạt | `tests/integration/booking-demand.test.ts` — uses only open demand, preserves exact units and never writes inventory, with owner scope and stable retries; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-BOOK-25 / TC-BOOK-25 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Đặt trước; Nhận đủ hoặc một phần cọc; Chứng từ khi xác nhận thực nhận, không doanh thu chỉ từ phiếu; tích hợp blocked.; Phụ thuộc. |
| AC-BOOK-26 / TC-BOOK-26 | Đạt | `tests/integration/cashbook-workspace.test.ts` — allocates yesterday’s deposit but only receives the remaining cash on invoice day |
| AC-BOOK-27 / TC-BOOK-27 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Thao tác hoãn; Gộp, hủy có tiền, kết thúc chưa chốt; Không bật ghi dữ liệu; không điều chỉnh tồn.; Phụ thuộc. |
| AC-BOOK-28 / TC-BOOK-28 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao chép độc lập, tab xử lý nguồn giao với các tab POS, popup tìm nhanh đầy đủ theo mẫu. |
| AC-BOOK-29 / TC-BOOK-29 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao cá nhân, lựa chọn dòng, tùy biến cột hoặc API xuất phiếu. |
| AC-BOOK-30 / TC-BOOK-30 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): In; Bấm in khi chưa có mẫu; Mẫu Pending, không làm phát sinh tài chính.; Phụ thuộc. |
| AC-BOOK-31 / TC-BOOK-31 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao chép độc lập, tab xử lý nguồn giao với các tab POS, popup tìm nhanh đầy đủ theo mẫu. |
| AC-BOOK-32 / TC-BOOK-32 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao chép độc lập, tab xử lý nguồn giao với các tab POS, popup tìm nhanh đầy đủ theo mẫu. |
| AC-BOOK-33 / TC-BOOK-33 | Hoãn | 153.1 DEC-PND-006: người bán và nhân viên lịch sử. |
| AC-BOOK-34 / TC-BOOK-34 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 77–78; Khách lẻ đặt tại shop, sau đó chọn giao không có người nhận; thử phiếu rỗng; Khách lẻ hợp lệ; giao thiếu người nhận hoặc không có dòng hợp lệ bị chặn. |
| AC-BOOK-35 / TC-BOOK-35 | Chưa đạt | `tests/integration/booking-demand.test.ts` — uses only open demand, preserves exact units and never writes inventory, with owner scope and stable retries; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-BOOK-36 / TC-BOOK-36 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 82–83,86; Lưu ba đơn giá trị 303.300 với P=0,100.000,303.300; Còn 303.300,203.300,0; trạng thái Phiếu tạm độc lập thanh toán. |
| AC-BOOK-37 / TC-BOOK-37 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 84–85; Tiền mặt đưa 350.000 trả đủ đơn 303.300; Tiền thừa 46.700, chỉ thực thu 303.300. |
| AC-BOOK-38 / TC-BOOK-38 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 86–87; Nhập khoản giữ vượt giá trị hoặc chuyển khoản vượt mức; Không ghi thu vượt; không tự ghi công nợ; xử lý dư Pending. |
| AC-BOOK-39 / TC-BOOK-39 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 88–90; Nhập số tiền nhưng chưa xác nhận; sau đó xác nhận một lần; Chưa xác nhận không phiếu thu; khi xác nhận có chứng từ hợp lệ; chưa doanh thu. |
| AC-BOOK-40 / TC-BOOK-40 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 91–92; Tiền mặt không tài khoản bank; thử sửa lịch sử thu; Không bắt buộc bank; lịch sử không sửa trực tiếp; hoàn/điều chỉnh Pending. |
| AC-BOOK-41 / TC-BOOK-41 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 93–96; Mở Xử lý đơn sau khi bảng giá thay đổi, nhấn LƯU; Đúng mã và dữ liệu đã lưu, giữ giá; không hóa đơn/kho. |
| AC-BOOK-42 / TC-BOOK-42 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 97–98; Sửa đơn có cọc 100.000: tổng mới 90.000 rồi 120.000; Chặn 90.000; 120.000 có thể lưu nếu đủ quyền/hợp lệ; cọc không đổi. |
| AC-BOOK-43 / TC-BOOK-43 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 99–100; Đổi khách đơn chưa có giao dịch rồi thử đơn đã có tiền hoặc hóa đơn; Chỉ trường hợp đầu trong phạm vi; phần đã chuyển bất biến. |
| AC-BOOK-44 / TC-BOOK-44 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao chép độc lập, tab xử lý nguồn giao với các tab POS, popup tìm nhanh đầy đủ theo mẫu. |
| AC-BOOK-45 / TC-BOOK-45 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 104–106; Đơn 303.300 đã trả 303.300 rồi tạo hóa đơn; Còn thu 0, không thu lại 303.300; phân bổ không quá số tiền khả dụng. |
| AC-BOOK-46 / TC-BOOK-46 | Đạt | `tests/integration/cashbook-workspace.test.ts` — allocates yesterday’s deposit but only receives the remaining cash on invoice day |
| AC-BOOK-47 / TC-BOOK-47 | Chưa đạt | Thiếu chức năng — `BookingWorkspace.tsx`: không có sao chép độc lập, tab xử lý nguồn giao với các tab POS, popup tìm nhanh đầy đủ theo mẫu. |
| AC-BOOK-48 / TC-BOOK-48 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 109–110; Thử vượt lượng nguồn hoặc chỉ chuyển một phần; Chặn vượt và không bật xử lý từng phần; toàn bộ lượng chưa xử lý mới hợp lệ. |
| AC-BOOK-49 / TC-BOOK-49 | Đạt | `tests/integration/local-pos-source.test.ts` — allows exactly one conversion with distinct keys and leaves demand after a refused sale |
| AC-BOOK-50 / TC-BOOK-50 | Đạt | `tests/integration/delivery-workspace.test.ts` — uses booking discount snapshot and deposit exactly once, releases deposit and reopens on pre-pickup cancellation |
| AC-BOOK-51 / TC-BOOK-51 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 113–114; Thanh toán thành công, Cancel in; thử lỗi in; Hóa đơn vẫn tồn tại, không lặp tài chính; in lại được. |
| AC-BOOK-52 / TC-BOOK-52 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 115; Người thiếu quyền tạo/nhận tiền/xử lý/tạo hóa đơn gọi UI và API; Từ chối hành vi thiếu quyền, không ghi dữ liệu; matrix cụ thể Pending. |
| AC-BOOK-53 / TC-BOOK-53 | Đạt | `tests/integration/cashbook-workspace.test.ts` — rolls back invoice, cash and stock if allocation fails after posting |
| AC-BOOK-54 / TC-BOOK-54 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 90,104–106; Cọc nhận kỳ trước, hóa đơn kỳ sau, có phí giao; Không tính doanh thu order-only hoặc hai lần; chi tiết kỳ/phân bổ chưa chốt, không phát hành tính năng thiếu nguồn. |

## invoice-create-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/hoa-don/invoice-create-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-INV2-01 / TC-INV2-01 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Ba chế độ, Bán giao hàng có bố cục đã chốt; Mở màn, kiểm 3 chế độ và vùng; Bán thường theo AC19+, Bán nhanh theo AC33+; Scope. |
| AC-INV2-02 / TC-INV2-02 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tab hóa đơn và điều khiển x; Kiểm nhãn và điều khiển; đóng khi có dữ liệu theo D105; Partial. |
| AC-INV2-03 / TC-INV2-03 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Menu lối tắt không mở nghiệp vụ ngoài phạm vi; Kiểm Đặt hàng/Sửa chữa không được bật khi chưa chốt; Scope. |
| AC-INV2-04 / TC-INV2-04 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-05 / TC-INV2-05 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-06 / TC-INV2-06 | Hoãn | 153.1 DEC-PND-006: người bán. |
| AC-INV2-07 / TC-INV2-07 | Hoãn | SFB-08 ADR 0006: loại Kênh bán toàn hệ thống. |
| AC-INV2-08 / TC-INV2-08 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-09 / TC-INV2-09 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-10 / TC-INV2-10 | Hoãn | ADR 0018: không gọi dịch vụ bên ngoài khi chưa có hợp đồng. |
| AC-INV2-11 / TC-INV2-11 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Thông tin giao nhận; Kiểm các trường, cảnh báo thiếu địa chỉ lấy; Partial. |
| AC-INV2-12 / TC-INV2-12 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-13 / TC-INV2-13 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): COD có bật/tắt và số tiền; Kiểm hiển thị; không mặc định công thức hoặc post doanh thu; Partial. |
| AC-INV2-14 / TC-INV2-14 | Hoãn | ADR 0018: không gọi dịch vụ bên ngoài khi chưa có hợp đồng. |
| AC-INV2-15 / TC-INV2-15 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Popup giảm giá có VND/%; Kiểm hai lựa chọn; quy tắc D116–119, chưa chạy test; Partial. |
| AC-INV2-16 / TC-INV2-16 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Thanh toán là action chính; Kiểm hiển thị; posting phải bị chặn cho tới khi đủ hợp đồng; Blocked. |
| AC-INV2-17 / TC-INV2-17 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Kế thừa giá và doanh thu; Kiểm thiết kế không thay snapshot/không coi COD chưa thu là doanh thu; Design. |
| AC-INV2-18 / TC-INV2-18 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Dữ liệu cá nhân và quyền; Kiểm mẫu không có PII, quyền dữ liệu chi tiết Pending RBAC; Design. |
| AC-INV2-19 / TC-INV2-19 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Bố cục Bán thường; D43–44: Mở Bán thường; giỏ trái, danh mục/khách/thanh toán phải, F3/F4 và tab chung; không có panel giao nhận.; UI. |
| AC-INV2-20 / TC-INV2-20 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-21 / TC-INV2-21 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Giá theo bảng áp dụng và thêm hàng; D49–50: Giá hợp lệ 68.000 hoặc 0 hiển thị là giá, click tạo dòng trong tab hiện hành, không posting; xử lý thiếu nguồn giá chờ checkout.; Partial. |
| AC-INV2-22 / TC-INV2-22 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-23 / TC-INV2-23 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-24 / TC-INV2-24 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-25 / TC-INV2-25 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Không mất giỏ; D61: Thêm hàng rồi đổi bộ lọc/đổi chế độ danh mục, các dòng hóa đơn vẫn còn.; UI. |
| AC-INV2-26 / TC-INV2-26 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Thêm và sửa lượng; D62–65: Hàng mới lên đầu, mặc định 1; nhập và +/-; thêm cùng SKU/đơn vị tăng dòng phù hợp; D114 chọn phù hợp giá/ghi chú; tie-break nếu nhiều ứng viên tương đương Pending.; Partial. |
| AC-INV2-27 / TC-INV2-27 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-28 / TC-INV2-28 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Giá và thành tiền; D70–71: Thử quyền cho phép/từ chối sửa, giữ giá gốc/giá thực tế, tính lượng × giá; độ chính xác/giảm giá dòng chờ hợp đồng.; Partial. |
| AC-INV2-29 / TC-INV2-29 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Kiểm tra tồn tổng hợp; D72–73: Cùng SKU 2 dòng và 1 đơn vị quy đổi; so tổng về đơn vị cơ bản với tồn; vượt tồn cảnh báo đỏ, không nhân tồn.; Design. |
| AC-INV2-30 / TC-INV2-30 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-31 / TC-INV2-31 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-32 / TC-INV2-32 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chặn nghiệp vụ chưa chốt; D78–79: Draft không post; giảm giá theo D116–119; checkout UI và posting production chờ hợp đồng.; Blocked. |
| AC-INV2-33 / TC-INV2-33 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 80–88; Bán nhanh; Mở mode; không có danh mục, có F3/F4, panel tổng/giảm/thu và ghi chú; tách dòng dùng chung.. |
| AC-INV2-34 / TC-INV2-34 | Chưa đạt | Thiếu chức năng — `PosWorkspace.tsx`: picker giỏ hiện hành không có đủ ảnh/tồn nhu cầu, drawer nhóm/thuộc tính, chi tiết dòng phụ/ghi chú, thêm khách nhanh hoặc popup theo AC. |
| AC-INV2-35 / TC-INV2-35 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 93–96; Tồn khả dụng; Tồn 92, KH đặt 12 → có thể bán 92; thiếu nguồn KH đặt chỉ đánh dấu nhu cầu chưa có dữ liệu, không trừ tồn. Nếu tồn chưa biết thì khả dụng chưa có dữ liệu; quy đổi và cảnh báo đúng.. |
| AC-INV2-36 / TC-INV2-36 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 97–101; Ngân hàng; Không tài khoản vẫn bán tiền mặt; người thiếu quyền không thêm/sửa; QR và xác nhận ngân hàng blocked.. |
| AC-INV2-37 / TC-INV2-37 | Đạt | `tests/ui/pos-consent.spec.ts` — POS tách hàng, khách, bảng giá, tiền và xác nhận giữa các giỏ; đóng cuối mở giỏ mới; POS không đổi hoặc đóng giỏ trong lúc giữ yêu cầu thanh toán chưa rõ kết quả. |
| AC-INV2-38 / TC-INV2-38 | Chưa đạt | `tests/ui/pos-consent.spec.ts` — POS tách hàng, khách, bảng giá, tiền và xác nhận giữa các giỏ; chưa chứng minh chuyển mode giữ toàn bộ ghi chú và cảnh báo không tương thích. |
| AC-INV2-39 / TC-INV2-39 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 111–113; Chọn bảng giá; Mặc định chung, bảng phụ ngoài hiệu lực không áp dụng; có hàng thì preview, hủy giữ giá cũ; xác nhận cập nhật.. |
| AC-INV2-40 / TC-INV2-40 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 114–115; Merge và giá 0; Dòng khác giá/note không gộp; thiếu giá không thành 0; giá 0 hợp lệ hoặc xác nhận có quyền.. |
| AC-INV2-41 / TC-INV2-41 | Đạt | `tests/integration/invoice-pos.test.ts` — persists exact line and document discounts; returns cumulative net without unlocking source prices |
| AC-INV2-42 / TC-INV2-42 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — deduplicates split tender, gives change only on cash and traces stock to the invoice; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-INV2-43 / TC-INV2-43 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 124–125,129; COD và doanh thu; P=930k, paid=500k, còn 430k; COD không là thực thu, phí thu hộ loại doanh thu, phân bổ chi tiết blocked.. |
| AC-INV2-44 / TC-INV2-44 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-INV2-45 / TC-INV2-45 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 130–131; Lỗi/checkout; Giả lập lỗi xác nhận; giữ dữ liệu, không tạo chứng từ trùng; popup, nhiều phương thức, tiền thừa Pending.. |

## invoice-list-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/hoa-don/invoice-list-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-INV-001 / TC-INV-001 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 02–03; Tải danh sách 25 phiếu có ngày tạo khác ngày bán; 20 dòng, mới tạo trước; đổi cỡ trang 10/50/100. |
| AC-INV-002 / TC-INV-002 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-003 / TC-INV-003 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-004 / TC-INV-004 | Chưa đạt | `tests/ui/invoice-directory.spec.ts` — Hóa đơn hiển thị dòng đã lưu và đóng chi tiết khi đổi bộ lọc; chưa kiểm hai inline và sao/checkbox. |
| AC-INV-005 / TC-INV-005 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-006 / TC-INV-006 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — keeps store and sale snapshots, while date filtering uses Vietnam midnight; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-INV-007 / TC-INV-007 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-008 / TC-INV-008 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-009 / TC-INV-009 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 21,28; Mở sidebar; Không có filter Đối tác/Kênh bán. |
| AC-INV-010 / TC-INV-010 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-011 / TC-INV-011 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-012 / TC-INV-012 | Hoãn | 153.1 DEC-PND-006: người bán và lọc theo ID. |
| AC-INV-013 / TC-INV-013 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-014 / TC-INV-014 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-015 / TC-INV-015 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 34–38; Tìm không dấu, nhiều trường, thu gọn; AND/OR đúng; không nhân bản hóa đơn; giữ điều kiện. |
| AC-INV-016 / TC-INV-016 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-017 / TC-INV-017 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: bộ lọc và bảng thực chỉ mã, mã đặt, hàng, khách, ngày, phân trang, một chi tiết; thiếu bộ lọc/cấu hình/selection/export/tổng theo AC. |
| AC-INV-018 / TC-INV-018 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 44–47; Tài khoản đủ và thiếu quyền, gọi API trực tiếp; Chỉ 2 tab Thông tin/Lịch sử giao hàng, không hiện hai tab tài chính; API không trả dữ liệu trái quyền. |
| AC-INV-019 / TC-INV-019 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: không có chỉnh sửa/đổi metadata/sao chép và liên kết/lịch sử giao đầy đủ. |
| AC-INV-020 / TC-INV-020 | Đạt | `tests/integration/invoice-pos.test.ts` — keeps store and sale snapshots, while date filtering uses Vietnam midnight |
| AC-INV-021 / TC-INV-021 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: không có chỉnh sửa/đổi metadata/sao chép và liên kết/lịch sử giao đầy đủ. |
| AC-INV-022 / TC-INV-022 | Chưa đạt | Thiếu chức năng — `InvoiceDirectory.tsx`: không có chỉnh sửa/đổi metadata/sao chép và liên kết/lịch sử giao đầy đủ. |
| AC-INV-023 / TC-INV-023 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 58–60; Mở action trả/in/QR; Nguồn hóa đơn bắt buộc khi trả; cap/mẫu/QR blocked. |
| AC-INV-024 / TC-INV-024 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 10–11; Kiểm tra toolbar và + Tạo mới; Không tự thực hiện nghiệp vụ Pending. |
| AC-INV-025 / TC-INV-025 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 43,51; Ví dụ 750k tiền hàng +30k ship, chưa thu; Khách cần trả 780k không đồng nhất doanh thu; nguồn ghi nhận theo BR-REV. |
| AC-INV-026 / TC-INV-026 | Chưa đạt | `tests/integration/stage-151-counter-permissions.test.ts` — enforces new counter rights and creator scope from fresh grants on the same authenticated session; còn thiếu chứng minh toàn bộ điều kiện. |

## delivery-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-DEL-01 / TC-DEL-01 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 01–06; Vào menu; Mở tổng quan; Không Dòng tiền/kết nối/đối tác; filter trên đầu. |
| AC-DEL-02 / TC-DEL-02 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 07–08; Ngày hiện tại 04/12/2026; Chọn 7 ngày; 28/11–04/12 theo giờ shop; đủ 6 tùy chọn. |
| AC-DEL-03 / TC-DEL-03 | Đạt | `tests/integration/delivery-workspace.test.ts` — validates the overview start against the effective end date in Vietnam |
| AC-DEL-04 / TC-DEL-04 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 09–10; Lần tải thành công T1; Refresh lỗi; Báo lỗi; timestamp không đổi. |
| AC-DEL-05 / TC-DEL-05 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 11–17; Đơn lỗi từ tháng trước; Chọn hôm nay; Card vẫn đếm đơn tồn đọng; click mở đúng tập. |
| AC-DEL-06 / TC-DEL-06 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 17; Một đơn lỗi chờ chuyển hoàn; Đếm cards; Có thể xuất hiện hai card, mỗi card distinct. |
| AC-DEL-07 / TC-DEL-07 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — keeps old alerts outside the filtered report and does not infer deadlines; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-DEL-08 / TC-DEL-08 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 20–22; 265 vận đơn pending, COD 322340000; Tải KPI; 265 và 322340000 dự kiến; không ghi nhận thực thu. |
| AC-DEL-09 / TC-DEL-09 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 21–22; Vận đơn hủy có COD; Tải tổng; Không cộng COD hủy; phí chỉ từ nguồn hợp lệ. |
| AC-DEL-10 / TC-DEL-10 | Chưa đạt | Thiếu chức năng — `DeliveryOverview.tsx`: bảng tổng quan hiện hành chưa đầy đủ chart metric, tooltip và export/phân trang theo AC. |
| AC-DEL-11 / TC-DEL-11 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 29; Tổng metric 0; Render; Không NaN/chia 0. |
| AC-DEL-12 / TC-DEL-12 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 30–33; Thiếu nguồn thu thực tế; Tải bảng; Không giả 0; giữ cột chính; GTB không bật. |
| AC-DEL-13 / TC-DEL-13 | Chưa đạt | Thiếu chức năng — `DeliveryOverview.tsx`: bảng tổng quan hiện hành chưa đầy đủ chart metric, tooltip và export/phân trang theo AC. |
| AC-DEL-14 / TC-DEL-14 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 34–35; Chọn khoảng ngày và trạng thái; Xem chi tiết, quay lại; Giữ bộ lọc đúng. |
| AC-DEL-15 / TC-DEL-15 | Chưa đạt | Thiếu chức năng — `DeliveryOverview.tsx`: bảng tổng quan hiện hành chưa đầy đủ chart metric, tooltip và export/phân trang theo AC. |
| AC-DEL-16 / TC-DEL-16 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 39–40; Chọn action; Xem vận đơn; Điều hướng đúng ID; không mutation. |
| AC-DEL-17 / TC-DEL-17 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 41–44; Ghi hóa đơn giao hàng; Tạo vận đơn và đóng gói; Chờ xử lý → Đang lấy hàng; chưa xuất. |
| AC-DEL-18 / TC-DEL-18 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 45; Chờ lấy lại; Thử lấy lần nữa; Đang lấy hàng; chưa xuất. |
| AC-DEL-19 / TC-DEL-19 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again (reason gate, no cash, no new stock movement, cancellation blocked). |
| AC-DEL-20 / TC-DEL-20 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 48–50; Hàng đang giao thất bại; Chờ chuyển hoàn, đang chuyển hoàn, nhận; Đã chuyển hoàn; invoice Không giao được; không tự hoàn tiền. |
| AC-DEL-21 / TC-DEL-21 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again (reason gate, no cash, no new stock movement, cancellation blocked). |
| AC-DEL-22 / TC-DEL-22 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again (reason gate, no cash, no new stock movement, cancellation blocked). |
| AC-DEL-23 / TC-DEL-23 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 53; Chuyển trạng thái hợp lệ; Đọc lịch sử; Có actor/time/from/to/reason; chỉ đọc. |
| AC-DEL-24 / TC-DEL-24 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again |
| AC-DEL-25 / TC-DEL-25 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — rolls back state when inventory drops after invoice creation and guards invalid transitions; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-DEL-26 / TC-DEL-26 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again |
| AC-DEL-27 / TC-DEL-27 | Đạt | `tests/integration/delivery-workspace.test.ts` — returns only the eight good units against pickup cost and reduces only their unpaid COD |
| AC-DEL-28 / TC-DEL-28 | Đạt | `tests/integration/invoice-pos.test.ts` — uses one shared allowance for chuyển hoàn and a return against the same pickup |
| AC-DEL-29 / TC-DEL-29 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again |
| AC-DEL-30 / TC-DEL-30 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — batches COD, records PT/PC and keeps any unpaid balance, without posting twice; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-DEL-31 / TC-DEL-31 | Đạt | `tests/integration/delivery-workspace.test.ts` — uses booking discount snapshot and deposit exactly once, releases deposit and reopens on pre-pickup cancellation |
| AC-DEL-32 / TC-DEL-32 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 69–70; Tiền nhân viên giữ; Xem báo cáo; Không tự đồng nhất tiền đã bàn giao; không có trang Dòng tiền. |
| AC-DEL-33 / TC-DEL-33 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 71–74; COD gồm phí thu hộ; Ghi nhận thực thu hợp lệ; Doanh thu loại phí thu hộ; bàn giao không cộng lần hai. |
| AC-DEL-34 / TC-DEL-34 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 73; Chuyển hoàn có tiền đã thu; Đã chuyển hoàn; Không tự tạo hoàn tiền/cấn nợ; Pending. |
| AC-DEL-35 / TC-DEL-35 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 75–76; Chỉ quyền xem số lượng; Xem, export; Không lộ tiền qua bảng/tooltip/file. |
| AC-DEL-36 / TC-DEL-36 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 77; Đổi trạng thái tại Vận đơn; Refresh cả hai báo cáo và hóa đơn; Cùng trạng thái nguồn; không lưu bản sao độc lập. |

## sales-return-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/tra-hang/sales-return-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-SRET-01 / TC-SRET-01 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Danh sách mặc định; Có phiếu ngày tạo/ngày trả khác nhau, mở trang; Tháng này theo ngày trả; mới tạo trước; 20 dòng; Đặc tả. |
| AC-SRET-02 / TC-SRET-02 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phân trang; Chọn 10/50/100; Kích thước đúng, không nhân bản; Đặc tả. |
| AC-SRET-03 / TC-SRET-03 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-04 / TC-SRET-04 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-05 / TC-SRET-05 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Inline; Mở A rồi B; Chỉ B mở, không đổi lựa chọn; Đặc tả. |
| AC-SRET-06 / TC-SRET-06 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-07 / TC-SRET-07 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-08 / TC-SRET-08 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-09 / TC-SRET-09 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-10 / TC-SRET-10 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-11 / TC-SRET-11 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-12 / TC-SRET-12 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tìm nhanh; Nhập mã phiếu trả; Chỉ trả kết quả phù hợp; Đặc tả. |
| AC-SRET-13 / TC-SRET-13 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tìm nâng cao; Nhập hàng và khách không dấu; AND giữa trường, OR nội trường, không nhân dòng; Đặc tả. |
| AC-SRET-14 / TC-SRET-14 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-15 / TC-SRET-15 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Empty/error; Không kết quả và lỗi tải lần lượt; Phân biệt hai trạng thái, không giả số liệu; Đề xuất kỹ thuật. |
| AC-SRET-16 / TC-SRET-16 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-17 / TC-SRET-17 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Quyền link; Người dùng không có quyền đối tượng; Không truy cập/rò dữ liệu đích; Phụ thuộc. |
| AC-SRET-18 / TC-SRET-18 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-19 / TC-SRET-19 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-20 / TC-SRET-20 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — offers only posted direct POS lines with immutable quantities and rejects unrelated sources; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SRET-21 / TC-SRET-21 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — offers only posted direct POS lines with immutable quantities and rejects unrelated sources; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SRET-22 / TC-SRET-22 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Dòng cùng SKU; Hai dòng nguồn cùng SKU giá khác; Kiểm cap và giá theo từng dòng nguồn; Phụ thuộc. |
| AC-SRET-23 / TC-SRET-23 | Đạt | `tests/integration/local-pos-source.test.ts` — records the sold unit factor and exact return amount even after catalog price changes |
| AC-SRET-24 / TC-SRET-24 | Đạt | `tests/integration/invoice-pos.test.ts` — persists exact line and document discounts; returns cumulative net without unlocking source prices |
| AC-SRET-25 / TC-SRET-25 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Làm tròn; Dòng 3 đơn vị tổng 100đ, trả 3 lần; Tổng không vượt 100đ, lần cuối khớp dư; Phụ thuộc. |
| AC-SRET-26 / TC-SRET-26 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hàng giá 0; Trả hàng tặng hợp lệ; Giá trị trả 0, lượng kiểm riêng; Phụ thuộc. |
| AC-SRET-27 / TC-SRET-27 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Nháp/chưa nhận; Lập phiếu, chưa nhận; Không tăng kho; Phụ thuộc. |
| AC-SRET-28 / TC-SRET-28 | Đạt | `tests/integration/invoice-pos.test.ts` — receives sellable stock once from the original POS movement, without an automatic refund |
| AC-SRET-29 / TC-SRET-29 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chưa xuất; Hàng giao chưa xuất kho, yêu cầu trả; Không cộng kho; Phụ thuộc. |
| AC-SRET-30 / TC-SRET-30 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hàng hỏng; Khách trả hàng đã mở; Không tự đưa vào tồn bán được; Phụ thuộc. |
| AC-SRET-31 / TC-SRET-31 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Cost; Giá bán 250k, cost lịch sử 150k; Nhập lại cost 150k; giữ lịch sử, cập nhật bình quân nếu hợp lệ; Phụ thuộc. |
| AC-SRET-32 / TC-SRET-32 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Cost thiếu; Không có snapshot xuất hoặc tồn âm; Không dùng giá bán/0 thay; chờ rule; Phụ thuộc. |
| AC-SRET-33 / TC-SRET-33 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Giá bán/nhập cuối; Hoàn thành restock; Không đổi giá bán/giá nhập cuối; Phụ thuộc. |
| AC-SRET-34 / TC-SRET-34 | Đạt | `tests/integration/invoice-pos.test.ts` — separates same-invoice debt offsets from confirmed partial refunds against original cash and bank receipts |
| AC-SRET-35 / TC-SRET-35 | Đạt | `tests/integration/invoice-pos.test.ts` — separates same-invoice debt offsets from confirmed partial refunds against original cash and bank receipts |
| AC-SRET-36 / TC-SRET-36 | Đạt | `tests/integration/invoice-pos.test.ts` — separates same-invoice debt offsets from confirmed partial refunds against original cash and bank receipts |
| AC-SRET-37 / TC-SRET-37 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Doanh thu; Cấn300k và chi100k tiền hàng đủ điều kiện; Giảm doanh thu 100k đúng một lần; Phụ thuộc. |
| AC-SRET-38 / TC-SRET-38 | Đạt | `tests/integration/delivery-workspace.test.ts` — refuses a return until COD is fully settled, then separately disburses proven actual receipt |
| AC-SRET-39 / TC-SRET-39 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Cạnh tranh; Hai request cùng trả phần còn lại; Không vượt cap, không restock/chi trùng; Phụ thuộc. |
| AC-SRET-40 / TC-SRET-40 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-41 / TC-SRET-41 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hủy hoàn thành; Bấm hủy phiếu đã trả; Không bật khi chưa chốt reversal; Phụ thuộc. |
| AC-SRET-42 / TC-SRET-42 | Chưa đạt | Thiếu chức năng — `SalesReturns.tsx`: không có bộ lọc nâng cao/tổng, sao/selection/cột, sao chép, chỉnh note hoặc xuất trong workspace thật. |
| AC-SRET-43 / TC-SRET-43 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): In; In chứng từ; Không ghi nhận tài chính mới, mẫu chưa chốt; Phụ thuộc. |
| AC-SRET-44 / TC-SRET-44 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Giá nhập lại; Giá trên ảnh bằng giá trả; Không tự dùng làm cost; công thức UI Pending; Phụ thuộc. |
| AC-SRET-45 / TC-SRET-45 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phân quyền; Người xem không có quyền hoàn tiền/xem cost; Không thao tác hoặc lộ cost qua API/export; Phụ thuộc. |
| AC-SRET-46 / TC-SRET-46 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Danh sách; + Trả hàng; Mở modal chọn hóa đơn; Xác nhận. |
| AC-SRET-47 / TC-SRET-47 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Modal; Chọn nguồn hợp lệ; Tab Trả hàng chứa hàng và khách nguồn, không post; Xác nhận luồng; D54/64. |
| AC-SRET-48 / TC-SRET-48 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — offers only posted direct POS lines with immutable quantities and rejects unrelated sources; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SRET-49 / TC-SRET-49 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — offers only posted direct POS lines with immutable quantities and rejects unrelated sources; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SRET-50 / TC-SRET-50 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Lượng đang chọn 16, tổng 759k, không phí; Xem tổng; Hiển thị 759k theo mẫu, không suy ra thực chi; Ảnh 4; quan sát. |
| AC-SRET-51 / TC-SRET-51 | Hoãn | Plan 152: RET-002 đổi hàng/trả nhanh. |
| AC-SRET-52 / TC-SRET-52 | Hoãn | Plan 152: RET-002 đổi hàng/trả nhanh. |
| AC-SRET-53 / TC-SRET-53 | Hoãn | Plan 152: RET-002 đổi hàng/trả nhanh. |
| AC-SRET-54 / TC-SRET-54 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phiếu ghi nhận thành công; Print; In không phát sinh kho hoặc tiền mới; Xác nhận + D70/76; ảnh 6 là ví dụ in độc lập. |
| AC-SRET-55 / TC-SRET-55 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phiếu ghi nhận thành công; Cancel print; Phiếu vẫn hoàn tất; không rollback hoặc post thêm; Xác nhận trực tiếp. |
| AC-SRET-56 / TC-SRET-56 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Ghi nhận thất bại; Retry; Không giả thành công; giữ dữ liệu, kiểm trùng; Đề xuất kỹ thuật/Pending. |
| AC-SRET-57 / TC-SRET-57 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): UI có Thẻ/Ví hoặc tiền đã nhập chưa thực chi; Thử hoàn; Không bật ngoài cash/bank; không tạo phiếu chi khi chưa thực hoàn; D62–64; gate xác nhận tiền. |

## shipment-ac-tc.md

[Nguồn](../../docs-spec/06-testing/don-hang/van-don/shipment-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-SHIP-01 / TC-SHIP-01 | Đạt | `tests/integration/delivery-workspace.test.ts` — creates one invoice and shipment without stock, cash or a false POS invoice |
| AC-SHIP-02 / TC-SHIP-02 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 04–07; Ghi nhận tại shop hoặc phiếu đặt; Một hóa đơn tại shop và một phiếu đặt; Ghi nhận từng chứng từ; Không có vận đơn giao đi. |
| AC-SHIP-03 / TC-SHIP-03 | Đạt | `tests/integration/delivery-workspace.test.ts` — creates one invoice and shipment without stock, cash or a false POS invoice |
| AC-SHIP-04 / TC-SHIP-04 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 08–09; Sắp xếp và phân trang; 25 vận đơn có ngày tạo khác nhau; Mở mặc định và chuyển trang; 20 dòng mới nhất, 5 dòng trang hai; tùy chọn 10/20/50/100. |
| AC-SHIP-05 / TC-SHIP-05 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 10–11; Chọn nhiều; Danh sách nhiều trang; Chọn ở trang 1 rồi trang 2; Giữ lựa chọn cả hai trang. |
| AC-SHIP-06 / TC-SHIP-06 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 11; Đổi bộ lọc/tab; Có dòng đang chọn; Đổi tab hoặc bộ lọc; Selection rỗng. |
| AC-SHIP-07 / TC-SHIP-07 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 12; Inline; Hai vận đơn A và B; Mở A rồi B; Chỉ B mở. |
| AC-SHIP-08 / TC-SHIP-08 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 13; Empty; Không có kết quả phù hợp; Áp dụng bộ lọc; Thông báo không tìm thấy, số lượng 0. |
| AC-SHIP-09 / TC-SHIP-09 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SHIP-10 / TC-SHIP-10 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SHIP-11 / TC-SHIP-11 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 15–17; Ngày mặc định; Dữ liệu nhiều tháng; Mở màn hình; Ngày tạo tháng này, hoàn thành toàn thời gian. |
| AC-SHIP-12 / TC-SHIP-12 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 17; Ngày tùy chỉnh; Bản ghi trước, trong và sau khoảng; Lọc ngày tạo; Chỉ bản ghi trong khoảng theo bộ lọc chung. |
| AC-SHIP-13 / TC-SHIP-13 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-14 / TC-SHIP-14 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-15 / TC-SHIP-15 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-16 / TC-SHIP-16 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 03,24–27; Scope lọc; Mở sidebar; Quan sát bộ lọc; Không chi nhánh/đối tác/khai giá/đối soát nhanh; nội bộ pending không kích hoạt. |
| AC-SHIP-17 / TC-SHIP-17 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 29–32; Tìm nhanh và nâng cao; Vận đơn có mã và tên có dấu; Tìm mã; tìm tên không dấu và mã hóa đơn; Khớp theo quy tắc chung; AND giữa trường. |
| AC-SHIP-18 / TC-SHIP-18 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-19 / TC-SHIP-19 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-20 / TC-SHIP-20 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-21 / TC-SHIP-21 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-22 / TC-SHIP-22 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: chỉ q/state/from/to, phân trang và selection; không có lọc vùng/nhân viên/COD đa chọn, tab đếm, tùy biến cột. |
| AC-SHIP-23 / TC-SHIP-23 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: snapshot hiển thị nhưng không có workflow sửa người nhận/kiện hàng và liên kết nguồn đầy đủ. |
| AC-SHIP-24 / TC-SHIP-24 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: snapshot hiển thị nhưng không có workflow sửa người nhận/kiện hàng và liên kết nguồn đầy đủ. |
| AC-SHIP-25 / TC-SHIP-25 | Chưa đạt | Thiếu chức năng — `Shipments.tsx`: snapshot hiển thị nhưng không có workflow sửa người nhận/kiện hàng và liên kết nguồn đầy đủ. |
| AC-SHIP-26 / TC-SHIP-26 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SHIP-27 / TC-SHIP-27 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SHIP-28 / TC-SHIP-28 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 62–63; In; Vận đơn chưa in; Mở dialog rồi hủy; Không tự đánh dấu Đã in, không đổi kho/tài chính; mẫu Pending. |
| AC-SHIP-29 / TC-SHIP-29 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — posts actual split delivery payments once and atomically refunds only prepaid amounts while restoring booking deposit; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-SHIP-30 / TC-SHIP-30 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again (reason gate, no cash, no new stock movement, cancellation blocked). |
| AC-SHIP-31 / TC-SHIP-31 | Đạt | `tests/integration/delivery-workspace.test.ts` — batches COD, records PT/PC and keeps any unpaid balance, without posting twice |
| AC-SHIP-32 / TC-SHIP-32 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 67–69; Phí giao; Có phí thu hộ; Kiểm tra dữ liệu và doanh thu; Tách phí khỏi hàng, loại phí thu hộ khỏi doanh thu, không phí đối tác. |
| AC-SHIP-33 / TC-SHIP-33 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 73–74; Tạo và sửa metadata; Tồn 100; Tạo và sửa ghi chú vận đơn; Tồn 100, không tạo movement; mốc xuất riêng Pending. |
| AC-SHIP-34 / TC-SHIP-34 | Đạt | `tests/integration/delivery-workspace.test.ts` — returns only the eight good units against pickup cost and reduces only their unpaid COD |
| AC-SHIP-35 / TC-SHIP-35 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 75; Chưa xuất hoặc chưa nhận; Không có event xuất hoặc nhận; Thử nhập lại theo vận đơn; Không nhập lại kho. |
| AC-SHIP-36 / TC-SHIP-36 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 77; Hủy; Vận đơn đang giao; Thử thao tác hủy khi chưa chốt; Không thực thi hủy/posting chưa được duyệt. |
| AC-SHIP-37 / TC-SHIP-37 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): 78–82; Lịch sử; Sự kiện chuyển trạng thái hợp lệ từ nguồn chung; Xem lịch sử ở các màn và thử sửa; Cùng trạng thái nguồn, lịch sử actor/time/state/note bất biến; mapping Pending. |
| AC-SHIP-38 / TC-SHIP-38 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — assigns active internal employees with replay, version, audit, terminal-state and auth checks; exports exact selected or filtered rows; còn thiếu chứng minh toàn bộ điều kiện. |

## cashbook-ac-tc.md

[Nguồn](../../docs-spec/06-testing/so-quy/cashbook-ac-tc.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| AC-CASH-001 / TC-CASH-001 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-002 / TC-CASH-002 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tổng quỹ; Tiền mặt 10m, bank 5m; Chọn Tổng quỹ; Tồn 15m; không phải quỹ ghi phiếu. |
| AC-CASH-003 / TC-CASH-003 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): KPI mẫu; O=0, thu 9.907m, chi 9.907m; Tải kỳ; O=0; I=9.907m; E=−9.907m; C=0. |
| AC-CASH-004 / TC-CASH-004 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Quỹ đầu kỳ; Thu 500k trước kỳ, chi 100k trong kỳ; Xem kỳ; O=500k, C=400k. |
| AC-CASH-005 / TC-CASH-005 | Chưa đạt | Thiếu chức năng: bộ lọc theo người tạo chưa có. `cashbook-category-export.test.ts` đã kiểm lọc loại thu chi không đổi KPI, chưa chứng minh bộ lọc actor. |
| AC-CASH-006 / TC-CASH-006 | Đạt | `tests/integration/cashbook-workspace.test.ts` — posts/replays an exact transfer and reverses both legs without duplicating money |
| AC-CASH-007 / TC-CASH-007 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-008 / TC-CASH-008 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Loại chứng từ; Có thu và chi; Bỏ hết lựa chọn loại; Hiện cả thu chi. |
| AC-CASH-009 / TC-CASH-009 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-010 / TC-CASH-010 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phân trang; Có 51 phiếu; Chọn 20, sang trang; 20 dòng mặc định, số liệu toàn tập. |
| AC-CASH-011 / TC-CASH-011 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-012 / TC-CASH-012 | Đạt | `tests/ui/cashbook-category-export.spec.ts` — cashbook selection survives paging, exports only chosen vouchers and clears on filter; `tests/integration/cashbook-category-export.test.ts` — keeps category history, filters without changing totals, exports selected vouchers across pages. |
| AC-CASH-013 / TC-CASH-013 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-014 / TC-CASH-014 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Inline; Hai phiếu; Mở lần lượt; Chỉ một inline. |
| AC-CASH-015 / TC-CASH-015 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Thu tiền mặt; Đủ dữ liệu, thực nhận 100k; Lưu; Một phiếu thu +100k. |
| AC-CASH-016 / TC-CASH-016 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chi tiền mặt; Quỹ đủ, chi 100k; Lưu; Một phiếu chi −100k. |
| AC-CASH-017 / TC-CASH-017 | Đạt | `tests/integration/cashbook-workspace.test.ts` — cannot spend one balance twice or leave a half-transfer on a failed debit |
| AC-CASH-018 / TC-CASH-018 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Số tiền không hợp lệ; Form mở; Nhập 0 hoặc âm; Không lưu. |
| AC-CASH-019 / TC-CASH-019 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Mã trùng; Mã đã dùng; Lưu mã đó; Chặn. |
| AC-CASH-020 / TC-CASH-020 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Ngân hàng thiếu tài khoản; Chọn bank; Lưu khi chưa chọn account; Chặn. |
| AC-CASH-021 / TC-CASH-021 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-022 / TC-CASH-022 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Bỏ form; Form đã nhập; Bỏ qua; Không phát sinh phiếu. |
| AC-CASH-023 / TC-CASH-023 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Lưu & In; Phiếu hợp lệ; Lưu & In rồi Cancel print; Phiếu vẫn tồn tại đúng một lần. |
| AC-CASH-024 / TC-CASH-024 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-025 / TC-CASH-025 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-026 / TC-CASH-026 | Chưa đạt | `cashbook-category-export.test.ts` đã chứng minh loại đã ngừng không thể dùng mới và tên snapshot giữ nguyên; thiếu ca trực tiếp thử xóa loại hệ thống có lịch sử. |
| AC-CASH-027 / TC-CASH-027 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — records only confirmed invoice receivable, with no synthetic cash receipt; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-028 / TC-CASH-028 | Chưa đạt | `tests/integration/invoice-pos.test.ts` — records only confirmed invoice receivable, with no synthetic cash receipt; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-029 / TC-CASH-029 | Chưa đạt | `tests/integration/supplier-debt.test.ts` — 149.3: unpaid, partial and full bank receipts then purchase return and referenced manual refund reconcile; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-030 / TC-CASH-030 | Đạt | `tests/integration/cashbook-workspace.test.ts` — allocates yesterday’s deposit but only receives the remaining cash on invoice day |
| AC-CASH-031 / TC-CASH-031 | Đạt | `tests/integration/cashbook-workspace.test.ts` — requires the cọc-aware cancel path and refunds the remaining balance atomically |
| AC-CASH-032 / TC-CASH-032 | Đạt | `tests/integration/invoice-pos.test.ts` — separates same-invoice debt offsets from confirmed partial refunds against original cash and bank receipts |
| AC-CASH-033 / TC-CASH-033 | Chưa đạt | `tests/integration/supplier-debt.test.ts` — 149.3: unpaid, partial and full bank receipts then purchase return and referenced manual refund reconcile; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-034 / TC-CASH-034 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Điều chỉnh nợ; Nợ 1m, chỉnh còn 800k không tiền; Lưu; Không biến động quỹ. |
| AC-CASH-035 / TC-CASH-035 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| AC-CASH-036 / TC-CASH-036 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| AC-CASH-037 / TC-CASH-037 | Đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices |
| AC-CASH-038 / TC-CASH-038 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): COD giao thành công; COD 429k chưa vào quỹ; Đổi giao thành công; Không thu. |
| AC-CASH-039 / TC-CASH-039 | Đạt | `tests/integration/delivery-workspace.test.ts` — batches COD, records PT/PC and keeps any unpaid balance, without posting twice |
| AC-CASH-040 / TC-CASH-040 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): COD từ hai màn; Sự kiện nhận cùng ID; Retry qua Hóa đơn/Vận đơn; Một phiếu thu. |
| AC-CASH-041 / TC-CASH-041 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Ship thu hộ; Hàng 399k+ship 30k; Nhận đủ; Quỹ +429k; doanh thu hàng tối đa 399k đủ điều kiện. |
| AC-CASH-042 / TC-CASH-042 | Đạt | `tests/integration/cashbook-workspace.test.ts` — posts/replays an exact transfer and reverses both legs without duplicating money |
| AC-CASH-043 / TC-CASH-043 | Đạt | `tests/integration/cashbook-workspace.test.ts` — cannot spend one balance twice or leave a half-transfer on a failed debit |
| AC-CASH-044 / TC-CASH-044 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Chuyển trùng quỹ; Nguồn=đích; Lưu; Chặn. |
| AC-CASH-045 / TC-CASH-045 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Sửa số tiền; Phiếu đã lưu; Mở sửa; Số tiền không sửa trực tiếp. |
| AC-CASH-046 / TC-CASH-046 | Chưa đạt | Thiếu chức năng — `CashbookDirectory.tsx`: bộ lọc tài khoản/q/ngày/hướng tiền, không có lọc người tạo, ghi chú nâng cao, tùy chọn sao/cột/selection, loại thu chi/hạch toán hoặc sửa ghi chú; 152.2 BE-18 chỉnh một phần. |
| AC-CASH-047 / TC-CASH-047 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hủy thiếu lý do; Phiếu ghi nhầm; Hủy không lý do; Chặn. |
| AC-CASH-048 / TC-CASH-048 | Đạt | `tests/integration/cashbook-workspace.test.ts` — allocates yesterday's deposit but only receives the remaining cash on invoice day (direct void of source deposit rejected). |
| AC-CASH-049 / TC-CASH-049 | Chưa đạt | `tests/integration/customer-debt-reversal.test.ts` — voids a manually collected receipt exactly once, reverses original allocations and unapplied credit, and protects funds and returns; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-050 / TC-CASH-050 | Đạt | `tests/integration/cashbook-category-export.test.ts` — keeps category history, filters without changing totals, exports selected vouchers across pages (22 vouchers, selected CSV and filtered XLSX); `tests/ui/cashbook-category-export.spec.ts` — cashbook selection survives paging, exports only chosen vouchers and clears on filter. Staff cashbook deny-by-default remains covered by SYS-AC-20 and stage-151-counter-permissions. |
| AC-CASH-051 / TC-CASH-051 | Đạt | `tests/integration/cashbook-workspace.test.ts` — denies staff, wrong Origin, and a non-enabled app; stage-151-counter-permissions enforces new counter rights and creator scope from fresh grants on the same authenticated session. |
| AC-CASH-052 / TC-CASH-052 | Chưa đạt | `tests/integration/stage-151-counter-permissions.test.ts` — enforces new counter rights and creator scope from fresh grants on the same authenticated session; còn thiếu chứng minh toàn bộ điều kiện. |
| AC-CASH-053 / TC-CASH-053 | Đạt | `tests/integration/cashbook-workspace.test.ts` — posts/replays an exact transfer and reverses both legs without duplicating money |
| AC-CASH-054 / TC-CASH-054 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Không đổi kho; Phiếu thủ công/chuyển quỹ; Ghi nhận; Tồn kho không đổi. |
| AC-CASH-055 / TC-CASH-055 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Phương thức không hỗ trợ; Chọn ví mới; Tạo voucher; Không có lựa chọn ví; không tự đổi dữ liệu cũ. |
| AC-CASH-056 / TC-CASH-056 | Hoãn | Plan 152: RET-002. |

## system-acceptance-v1.0.md

[Nguồn](../../docs-spec/06-testing/system-acceptance-v1.0.md)

| AC/TC | Kết luận | Bằng chứng / lỗi còn lại |
|---|---|---|
| SYS-AC-01 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Tồn 2, xuất 3 tại shop; Chặn; không ghi movement hoặc hoàn tất xuất; không giảm tồn. |
| SYS-AC-02 | Đạt | `tests/integration/local-pos-source.test.ts` — serializes competing sales, keeps exact cash and freezes the price/quantity before returns |
| SYS-AC-03 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Cùng SKU nhiều dòng và UOM, tổng quy đổi vượt tồn; Chặn theo tổng đơn vị cơ bản. |
| SYS-AC-04 | Đạt | `tests/integration/booking-demand.test.ts` — uses only open demand, preserves exact units and never writes inventory, with owner scope and stable retries |
| SYS-AC-05 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again |
| SYS-AC-06 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): SKU có tồn âm từ dữ liệu cũ; Hiển thị dấu âm; không tự set 0; đường phục hồi/cost vẫn gate. |
| SYS-AC-07 | Đạt | `tests/integration/invoice-pos.test.ts` — receives sellable stock once from the original POS movement, without an automatic refund |
| SYS-AC-08 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Trả vượt số lượng nguồn còn trả; Chặn; không tạo dòng tiền/kho; RET-002 chỉ bật khi gate đóng. |
| SYS-AC-09 | Hoãn | Plan 152: RET-002. |
| SYS-AC-10 | Đạt | `tests/integration/cashbook-workspace.test.ts` — allocates yesterday’s deposit but only receives the remaining cash on invoice day |
| SYS-AC-11 | Đạt | `tests/integration/cashbook-workspace.test.ts` — posts/replays an exact transfer and reverses both legs without duplicating money |
| SYS-AC-12 | Đạt | `tests/integration/delivery-workspace.test.ts` — posts physical pickup once under concurrent consent; retry/giao thành công never posts again (reason gate, no cash, no new stock movement, cancellation blocked). |
| SYS-AC-13 | Chưa đạt | `tests/integration/delivery-workspace.test.ts` — batches COD, records PT/PC and keeps any unpaid balance, without posting twice; còn thiếu chứng minh toàn bộ điều kiện. |
| SYS-AC-14 | Chưa đạt | `tests/integration/customer-debt-reversal.test.ts` — voids a manually collected receipt exactly once, reverses original allocations and unapplied credit, and protects funds and returns; còn thiếu chứng minh toàn bộ điều kiện. |
| SYS-AC-15 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Đối soát Dashboard và báo cáo khác basis; UI/export ghi rõ basis; không báo sai lệch chỉ do khác basis. |
| SYS-AC-16 | Đạt | `tests/integration/invoice-pos.test.ts` — keeps store and sale snapshots, while date filtering uses Vietnam midnight |
| SYS-AC-17 | Chưa đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices; còn thiếu chứng minh toàn bộ điều kiện. |
| SYS-AC-18 | Chưa đạt | `tests/integration/customer-debt.test.ts` — collects FIFO, allows later manual allocation without a second PT, caps receipts and invoices; còn thiếu chứng minh toàn bộ điều kiện. |
| SYS-AC-19 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Mở POS, danh sách, báo cáo, lọc, export; Không có Kênh bán trong phạm vi mới. |
| SYS-AC-20 | Đạt | `tests/integration/stage-145-security.test.ts` — SYS-AC-20 rejects anonymous, expired and ungranted Staff on each new 149–151 endpoint and PDF download; print-snapshots — requires current explicit print grant and own invoice scope at both PDF endpoints; stage-151-counter-permissions — enforces new counter rights and creator scope from fresh grants on the same authenticated session. |
| SYS-AC-21 | Chưa đạt | Thiếu kiểm chứng riêng toàn bộ điều kiện (không kết luận chức năng hỏng): Hành động trên chứng từ có Pending nghiệp vụ; Không mở ghi thực chỉ vì đã có nút UI hoặc ảnh. |
| SYS-AC-22 | Đạt | `tests/integration/invoice-pos.test.ts` — uses one shared allowance for chuyển hoàn and a return against the same pickup |

Tổng: 384 tiêu chí; Đạt: 73, Chưa đạt: 298, Hoãn: 13.

## TEST-05 — luồng xuyên suốt

`tests/e2e/system-flow.spec.ts` — real receipt through discounted POS, debt allocation, supplier reversal, delivery COD and returns with reconciled daily report. Fixture `tests/fixtures/run-system-flow-e2e.mjs`; CI chạy riêng, không dùng dữ liệu website thật, số dư đầu kỳ thật hoặc in vật lý.

### 152.2 — đầu mối kiểm lại trên stack cuối

- AC-CASH-050, 005, 012, 026: đã kiểm `keeps category history, filters without changing totals, exports selected vouchers across pages` (HTTP) và `cashbook selection survives paging, exports only chosen vouchers and clears on filter` (UI). 050/012 đạt; 005/026 còn thiếu điều kiện riêng.
- COD thiếu: đã kiểm test `classifies a verified COD shortfall as carrier debt without cash, allows return, and settles carrier debt without charging customer twice` trong `tests/integration/delivery-workspace.test.ts`; kiểm Admin, audit/replay, nguồn tiền thật, trả hàng, ledger khách/hãng và nộp bù. Không tự coi phần hãng còn thiếu là tiền thu hoặc nợ khách.
- Staff giảm giá phiếu đặt, hiển thị trong chuyển hóa đơn: kiểm theo quyết định 23/12, còn POS chỉ Admin giảm giá. Bộ UI 152.2 đã chạy 6/6, không suy rộng thành kết quả mọi AC đặt hàng.

## Tổng hợp mã việc và blocker cần quyết định

| Mã việc | Đạt | Thiếu chức năng | Thiếu bằng chứng đầy đủ | Hoãn | Nhóm thiếu lớn |
|---|---:|---:|---:|---:|---|
| BE-13 / FE-11 | 14 | 10 | 25 | 1 | Khách: tìm hóa đơn/email và nợ, ảnh/nhập hồ sơ, quick-add và doanh số theo kỳ. |
| BE-35 / FE-32 | 8 | 13 | 31 | 2 | Đặt: nhiều bộ lọc, sao/selection/cột/xuất, sao chép và workflow tab nguồn. |
| BE-14 / FE-12 | 2 | 13 | 26 | 4 | POS: picker ảnh/nhóm/thuộc tính, dòng phụ/note, popup và thêm khách nhanh. |
| BE-15 / FE-13 | 1 | 14 | 10 | 1 | Hóa đơn: bộ lọc trạng thái/người bán/phương thức, cột, lựa chọn và export/tổng. |
| BE-16 / FE-14 | 5 | 11 | 22 | 0 | Vận đơn: lọc COD/người giao/vùng, tab đếm, cột và sửa metadata. |
| BE-37 / FE-34 | 10 | 3 | 23 | 0 | Giao hàng: chart/count/tooltip/export và bộ lọc/chế độ theo AC. |
| BE-17 / FE-15 | 7 | 14 | 33 | 3 | Trả bán: danh sách nâng cao, sao, cột, export, note; RET-002 đã hoãn. |
| BE-18 / FE-16 | 16 | 10 | 29 | 1 | Sổ quỹ: 152.2 loại thu/chi và export; còn lọc actor, sao/cột, hạch toán/sửa note. |
| TEST-05 | 10 | 0 | 11 | 1 | Luồng xuyên suốt có E2E; Dashboard/forecast 153, các invariant nhiều nguồn cần kiểm thêm. |

### CUS-AC001 — đã sửa và xác nhận

Lỗi thực: mặc định danh sách khách là all, sửa search API và initial/reset UI thành active; explicit all/inactive vẫn hợp lệ, export trực tiếp giữ contract cũ khi thiếu status (UI gửi bộ lọc đang dùng). Ca kiểm 25 active + 1 inactive, 20 dòng mới nhất và trang 2 thực chạy: customer-directory-http 8/8, Chromium customer-directory 1/1, lint pass. SYS-AC-20 trước đó 3 file/15 test pass. Stack tích hợp 152.2 carrier-shortfall-migration, delivery-workspace, cashbook-category-export, print-snapshots 25/25 pass theo lần chạy trên stack hợp nhất; UI category/selection 1/1, small UI 6/6.
