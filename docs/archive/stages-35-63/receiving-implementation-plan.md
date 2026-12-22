# Nhập hàng · Kế hoạch Chặng 44–48 · 17/12/2026

- [x] Chủ shop đã nghiệm thu [chặng 59](stage-59-verification.md) ngày 17/12/2026. Lưu nháp chưa có giá, hoàn thành với giá 0 và ghi tồn một lần.

Trạng thái: đã triển khai và kiểm local phạm vi Nhập hàng cốt lõi. Xem [kết quả Chặng 44–48](stage-44-48-verification.md) và các giới hạn (XLSX nhập nháp, chuyển khoản, số dư lịch sử). Nghiệm thu chặng 59 chỉ áp dụng cho phạm vi hồi quy nêu trên. Chưa phát hành.

## Hiện trạng đã đối chiếu

- Luồng thật ở /warehouse/receipts: form tạo phiếu tạm nằm chung danh sách. API danh sách giới hạn 100 phiếu, đã phân quyền xem theo người tạo/người được giao, chưa phải danh sách tìm/lọc/phân trang đầy đủ. Đã có hoàn thành phiếu, ghi tồn/giá vốn và snapshot/PDF; không viết lại nền đó.
- Chặng 42 đã chọn/tạo NCC từ phiếu nhập và giữ form; gắn ID nếu chọn từ danh bạ, cố định tên trên phiếu. Nhập tay cũ vẫn tương thích. Chặng 43 đã có cơ chế cột/xuất cho NCC để tham khảo, không dùng lẫn quyền và cấu hình với phiếu nhập.
- Spec: [Danh sách](../../../docs-spec/02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [Lập phiếu](../../../docs-spec/02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md), [AC/TC danh sách](../../../docs-spec/06-testing/mua-hang/nhap-hang/purchase-receipt-list-ac-tc.md), [AC/TC lập phiếu](../../../docs-spec/06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md).

| Chặng | Phạm vi | Tiêu chí chốt local |
|---|---|---|
| 44 · Danh sách và chi tiết | Nâng danh sách thật: tìm mã phiếu, tìm nâng cao theo hàng/NCC/ghi chú theo định nghĩa đã chốt, lọc trạng thái/ngày/người, mặc định 20, mỗi trang 10/20/50/100. Mở một chi tiết inline, liên kết NCC/SKU theo quyền, giữ snapshot. Chỉ hiện dữ liệu thực có nguồn; trường người nhập và trạng thái hủy nối khi nền ở 45 sẵn sàng. | Không rò phiếu ngoài phạm vi; phân trang ổn định; luồng đang chạy không đứt; phân biệt rỗng, lỗi và thiếu quyền. |
| 45 · Màn lập phiếu và bản nháp | Tách màn lập và mở lại draft, tìm bằng F3 theo SKU/tên/barcode, chọn đơn vị, tạo NCC/SKU bằng form dùng chung, nhập số lượng/giá/ghi chú. Nháp có ít nhất một dòng, được thiếu NCC hoặc giá; giá trống khác giá 0. Có phiên bản chống ghi đè, cảnh báo mất thay đổi. Hủy nháp có lý do/audit, sao chép chỉ thành nháp mới, không chép thanh toán. | Mở lại giữ đúng dữ liệu, mã cấp một lần; lưu/hủy nháp không phát sinh tồn, giá vốn, tiền. Kiểm tương thích phiếu cũ và tránh dùng bản ghi thiếu khi hoàn thành. |
| 46 · Tính tiền và ghi kho | Giảm dòng/phiếu, đơn giá decimal, phân bổ giảm, preview; tồn đơn vị cơ bản, giá vốn và giá nhập cuối. Cố định snapshot tiền/đơn vị, khóa phiếu xong; ghi chú theo quyền và audit. Nối ngày ghi nhận thực tế giờ VN. | Đối chiếu tiền và lượng khi nhiều đơn vị cùng SKU, hàng giá 0, nhập bù tồn âm. Hai lần hoàn thành chỉ ghi một lần; lỗi bất kỳ phải hoàn tác. Chưa bật nhánh ghi thanh toán nếu chưa qua 47. |
| 47 · Nhà cung cấp và Sổ quỹ | Tách giá trị cần trả của phiếu, tiền thực trả và nợ NCC. Đối chiếu sổ công nợ, quyền thanh toán, phương thức tiền mặt/chuyển khoản và tài khoản quỹ. Hợp đồng hoàn thành đầy đủ chỉ bật khi ghi kho/công nợ/phiếu chi cùng thành công hoặc cùng hoàn tác. | Trả 0 không sinh phiếu chi; trả một phần sinh đúng một phiếu chi; không đếm trùng khi mất phản hồi hoặc gửi lại. Phiếu lịch sử không tự ghi bù; đối chiếu số dư đầu kỳ tách riêng. |
| 48 · Công cụ và nghiệm thu local | Cột, sao theo tài khoản, chọn qua trang, Excel/CSV theo quyền, kiểm bản in. XLSX nhập dòng chỉ áp vào nháp, có preview và lỗi từng dòng; không bật đến khi hợp đồng mẫu và xử lý trùng rõ. Kiểm hồi quy liên phân hệ trước bàn giao. | Hai tài khoản cấu hình độc lập; xuất đúng tập; file lỗi không ghi một phần; kiểm luồng từ tạo SKU và NCC đến phiếu, thẻ kho, giá vốn, nợ và Sổ quỹ. |

## Nguyên tắc ưu tiên ADR

- [ADR 0018](../../adr/0018-pending-resolution.md) và [ADR 0019](../../adr/0019-inventory-ledger.md) ưu tiên spec cũ: không lùi ngày ghi nhận, chia giảm theo tỷ lệ và đối soát phần dư ở dòng cuối, kiểm giới hạn để không phân bổ âm hoặc vượt giá trị dòng. [ADR 0010](../../adr/0010-cost-contract.md): cho nhập bù tồn âm cũ, không tạo tồn âm mới; phí vận chuyển không cộng giá vốn. Không tự thay giá bán.
- [ADR 0014](../../adr/0014-cancel-reversal-matrix.md): chỉ hủy phiếu tạm theo quyền, phải có lý do; không hủy phiếu hoàn thành. Trả hàng nhập là module sau, chỉ đi từ phiếu gốc hợp lệ. Không tự bật VAT, thiết lập giá trong phiếu, icon chưa rõ hoặc nghiệp vụ hồi tố.
- Dữ liệu tài chính chưa có không hiển thị như số 0 thật. Chạy fixture riêng, không migration dữ liệu thật, không deploy trong các lượt local.
