# Khách hàng

[Tiến độ Store](README.md) · [Bán hàng và Sổ quỹ](sales-checklist.md)

## Đã kiểm trên bản thử

- [x] [Hồ sơ khách hàng](../archive/stages-64-122/stage-86-customer-handoff.md) · Sinh mã, cảnh báo số điện thoại trùng, địa chỉ mặc định, ngừng và kích hoạt lại khách.
- [x] [Thiết lập và xuất tệp](../archive/stages-64-122/stage-86-customer-handoff.md) · Trường bắt buộc, quyền xem liên hệ và xuất Excel hoặc CSV.
- [x] [Phiếu đặt](../archive/stages-64-122/stage-87-booking-customers.md) và [POS](../archive/stages-64-122/stage-104-invoice-pos-acceptance.md) · Đã có luồng gắn khách trong phạm vi thử sau chặng 86.

## Còn mở

- [ ] Đối chiếu lịch sử trên hồ sơ với hóa đơn, giao hàng và trả hàng bán. [Đánh giá chặng 85](../archive/stages-64-122/stage-85-customer-ledger-readiness.md) mô tả nguồn tại thời điểm đó.
- [ ] Xác nhận nguồn sổ công nợ, số dư và thu nợ trước khi hiển thị. Không dùng số 0 để thay dữ liệu chưa có.


## Chặng 151.1 — nền công nợ khách hàng (fixture cô lập)

- Migration 071 bổ sung khoản thu có đúng một PT, phân bổ theo hóa đơn có giới hạn ở DB, lịch sử bất biến, cấu trúc số dư đầu kỳ có nguồn, ngày đối chiếu và người nhập; không tạo bất kỳ số dư đầu kỳ thực tế nào.
- API quản trị POS thử: thu nợ FIFO mặc định, phân bổ thủ công một phần, phân bổ tiếp số chưa dùng không sinh PT thứ hai, điều chỉnh có lý do/đích số dư không đổi hóa đơn, quỹ hoặc tồn kho. Giao dịch thu không vượt phần nợ POS đã đối chiếu và không tạo số dư trả trước. Chỉ hiển thị số phát sinh trong phạm vi POS, không dùng số 0 thay cho dữ liệu COD hoặc đầu kỳ chưa có.
- Khoản thu công nợ riêng với tiền thanh toán ban đầu của hóa đơn; nguồn SUPPLIER_PAYMENT và SUPPLIER_REFUND vẫn giữ nguyên. Số nợ hóa đơn sau phân bổ dùng cả tiền cấn khi trả hàng và các khoản thu đã phân bổ.
- CUS-AC028/029: dấu phát sinh và số dư tích lũy từ lịch sử POS trước khi lọc ngày; AC030/031/032/033/036: FIFO, thủ công, không vượt chứng từ, phần chưa phân bổ, khóa tranh chấp và không ghi lặp; AC037/038/039: điều chỉnh đích số dư chỉ Admin, không sinh thu chi/tồn. CUS-AC025–027,034,040,049,050 chỉ xác nhận từng phần trong phạm vi POS; không đánh dấu hoàn thành toàn bộ.
- Còn mở: dữ liệu đầu kỳ/công nợ thực tế, giao hàng/COD và nguồn thu bổ sung khi hoàn tiền hàng bán (151.3), phân quyền chi tiết (151.5), báo cáo thu nợ (151.7). Có khoản thu chưa phân bổ thì yêu cầu phân bổ trước khi trả hàng để tránh cấn trùng. Nợ đã thu có thể tạo nghĩa vụ hoàn tiền, nhưng chưa có nguồn PC từ PT thu nợ; không đánh dấu hoàn tất hoàn tiền cho tình huống này. Chính sách bắt buộc hồ sơ dùng kiểm tra hiện hữu khi tạo khách; POS/Phiếu đặt chỉ chọn hồ sơ có sẵn, luồng tạo khách nhanh chưa có.

- Kiểm thử cô lập: 32 bài tích hợp (customer-debt, invoice-pos, cashbook-migrations, customer-directory-http) và 5 bài Playwright UI (customer-debt, customer-directory); không sử dụng dữ liệu/quỹ thực.
