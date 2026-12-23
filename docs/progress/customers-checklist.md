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


## Chặng 151.1 phần nối sau migration 080 — sổ công nợ giao hàng

- ADR0013 §3 xác nhận COD dự kiến là nợ khách từ lúc ghi hóa đơn, chưa phải tiền đã thu. Sổ chung ghi giá trị hóa đơn giao hàng dương; phân bổ cọc âm; giải phóng cọc dương khi hủy; hủy hóa đơn âm toàn bộ; chuyển hoàn âm phần giảm COD đã chứng minh; xác nhận COD âm theo tổng PT (gross), không dùng tiền net hay phí hãng vận chuyển. Số dư tích lũy trước lọc ngày; lịch sử hủy/giao lại không dùng lại khoản cọc hai lần.
- Tách nợ POS được phép thu khỏi COD còn theo dõi (gồm COD chưa giao, giao xong còn thiếu, và hàng chuyển hoàn còn chênh lệch). Không thu nợ POS tự động vào vận đơn hoặc dùng giá trị COD để tăng giới hạn thu POS. Theo dõi từng vận đơn, nguồn chưa đối chiếu được cảnh báo, không tính vào tổng COD xác minh. Điều chỉnh số dư chung không sinh thêm quỹ hoặc tồn; nếu nguồn giao hàng chưa đối chiếu, tạm chặn điều chỉnh.
- Phần nối sau 086/089 còn phải bổ sung phiếu trả hàng tài chính sau giao, PC hoàn tiền và khoản trả trước trực tiếp trên hóa đơn. Không đánh dấu hoàn tất toàn bộ COD/hoàn tiền cho đến khi các nguồn này được tích hợp và kiểm thử.


### Nối nguồn tài chính 086/089 trong stack 151

- Giá trị COD ban đầu = tổng hóa đơn − cọc Phiếu đặt đã phân bổ − tiền mặt/chuyển khoản trả trước đã ghi nhận. PT trả trước phát sinh âm trên sổ khách; PC hoàn lại khi hủy phát sinh dương; giải phóng cọc và hủy hóa đơn vẫn là hai sự kiện riêng.
- Trả hàng giao ghi âm toàn bộ giá trị thực tế theo chứng từ tài chính; COD còn lại chỉ trừ phần cấn nợ. Hoàn tiền thực chi ghi dương đúng PC đã xác nhận; tiền phí hãng không giảm nợ khách. Nếu đã có chứng từ tài chính chuyển hoàn, không cộng lại dòng giảm COD cũ. Trước khi chi thực tế, số dư âm phản ánh nghĩa vụ hoàn đã ghi nhận, không phải tiền đã hoàn.
- Kiểm chứng nguồn từng vận đơn: tổng cọc/tiền trả trước và PT/PC tương ứng, tổng xác nhận gross, cấn nợ từ chứng từ trả, trạng thái/hủy, và nguồn PC hợp lệ. Không cộng khoản chưa đối chiếu vào COD đã xác minh. COD chưa kết thúc đối soát vẫn không tự phân bổ từ thu nợ POS.
