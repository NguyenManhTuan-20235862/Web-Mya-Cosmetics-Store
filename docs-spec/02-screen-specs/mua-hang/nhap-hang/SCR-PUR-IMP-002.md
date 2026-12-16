# SCR-PUR-IMP-002 — Lập phiếu nhập hàng

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Functional Baseline v1.0 giới hạn · 02/12/2026 · 42/42 đề xuất đã được người dùng xác nhận (bao gồm quyết định giữ Pending).** 4 ảnh gốc hiện trong cuộc trò chuyện. Kế thừa các baseline v1.0 của IMP-001, Nhà cung cấp, Product, Inventory, Pricing, Dashboard và Kiểm kho. Không đổi các quyết định trước, ngoại trừ bổ sung nguồn dữ liệu danh sách theo IMP2-D39. Chi tiết UI chưa có ảnh và triển khai kỹ thuật vẫn mở. Các quy tắc nghiệp vụ là lựa chọn của shop, không khẳng định hành vi KiotViet. Không production-ready; không viết code.

## 1. Nguồn và phạm vi

| Ảnh | Quan sát trực tiếp trong chat |
|---|---|
| 01 | Toàn màn: tìm F3, grid/+ và 4 icon; bảng STT/Mã/Tên/ĐVT/Số lượng/Đơn giá/Giảm giá/Thành tiền; vùng trống Excel; panel phải và Lưu tạm/Hoàn thành. |
| 02 | Panel rỗng: người nhập/ngày, NCC +, mã tự động, mã đặt hàng nhập, trạng thái Phiếu tạm, số hóa đơn đầu vào, tổng/giảm/cần trả/note. |
| 03 | Gợi ý tìm hàng: ảnh, mã, tên, Giá 211,649.24, Tồn 0, Khách đặt 0; nguồn giá, số lượng kết quả và thao tác keyboard chưa xác minh. |
| 04 | Sau thêm hàng: tổng/cần trả 211,649; Tiền trả NCC (F8), Tiền mặt, 0; Tính vào công nợ −211,649. Đây là số hiển thị, không quan sát thấy toggle. |

Ảnh thiếu: danh sách dòng đã thêm, picker NCC, popup tạo mới, toolbar, nhập Excel, thanh toán, xác nhận và kết quả lưu. Người dùng yêu cầu giữ Pending, không yêu cầu thử giao dịch thật. Mã đặt hàng nhập và số hóa đơn có trong ảnh nhưng đã quyết định bỏ theo phạm vi shop; không khẳng định KiotViet đã bỏ.

## 2. Kế thừa bắt buộc

IMP-001: người tạo/mã bất biến, người nhập/ngày nhập sửa ở DRAFT, 0 giá hợp lệ, DRAFT không tác động nguồn, RECEIVED khóa nghiệp vụ (chỉ ghi chú nếu quyền và audit), CANCELLED giữ lịch sử, hủy RECEIVED Deferred. Product: một tồn theo SKU vật lý, đơn vị quy đổi không tạo tồn riêng; SKU mới tồn 0. Pricing: giá nhập cuối/giá vốn quy đổi từ đơn vị cơ bản; không thay đổi giá bán tự động. NCC: tổng mua và trả theo kỳ phát sinh; nợ hiện tại là ledger có dấu, độc lập bộ lọc kỳ; không trả vượt nợ, thanh toán liên kết Sổ quỹ không trùng. Nguồn giá nhập cuối và giá vốn nhập không âm đã chốt ở mục 7; định giá tồn âm, lịch ghi sổ chi tiết, quyền vẫn mở.

## 3. Bố cục và trạng thái

| Vùng | Nội dung và hành vi baseline giới hạn |
|---|---|
| Toolbar | F3 focus tìm; + tạo SKU; icon grid và bốn icon chưa rõ, không bật. Có loading/empty/error và retry gợi ý. |
| Bảng | STT, mã, tên, ĐVT, số lượng, đơn giá, giảm giá, thành tiền; note/xóa dòng, số tiền chỉ đọc. Mã đơn vị dùng ID ổn định. |
| Rỗng | Tải mẫu và chọn XLSX; không tự ghi khi chọn file. |
| Panel | Người nhập, ngày nhập, chọn/tạo NCC, mã tự động, trạng thái, tổng tiền, giảm phiếu, cần trả, tiền trả (F8 theo ảnh), công nợ tăng thêm, ghi chú. |
| Footer | Lưu tạm, Hoàn thành, trạng thái đang lưu; chống gửi trùng; lỗi giữ form. |

Trạng thái giao diện: new-clean → dirty → validating → saving-draft / confirming → posting → success / field-error / conflict / server-error. Dirty exit confirmation. DRAFT đã lưu có ID/mã; draft không tạo bút toán. RECEIVED chỉ đọc dữ liệu tài chính; nút hủy completed không kích hoạt. Nếu request timeout sau submit, tra kết quả theo operationId trước retry; không tự gửi lại bút toán. Các UI dialog chi tiết vẫn Pending.

## 4. Danh mục tính năng

| ID | Tính năng | D | Trạng thái |
|---|---|---|---|
| FT-IMP-012 | Khởi tạo phiếu và metadata | 01–03 | Confirmed (phạm vi đã chốt) |
| FT-IMP-013 | Chọn/tạo NCC | 04–05 | Confirmed (phạm vi đã chốt) |
| FT-IMP-014 | Tìm, thêm và sửa hàng | 06–12 | Confirmed (phạm vi đã chốt) |
| FT-IMP-015 | Giá nhập và giảm giá | 13–21 | Confirmed (phạm vi đã chốt) |
| FT-IMP-016 | Tồn và định giá | 22–27 | Confirmed (phạm vi đã chốt) |
| FT-IMP-017 | Thanh toán và công nợ | 28–30 | Confirmed (phạm vi đã chốt) |
| FT-IMP-018 | Lưu tạm, hoàn thành và thoát | 31–35 | Confirmed (phạm vi đã chốt) |
| FT-IMP-019 | Import Excel | 36–38 | Confirmed (phạm vi đã chốt) |
| FT-IMP-020 | Nguồn danh sách, quyền và Pending | 39–42 | Confirmed (phạm vi đã chốt) |

## 5. 42 quyết định đã xác nhận

| ID | Chủ đề | Đề xuất | Trạng thái |
|---|---|---|---|
| IMP2-D01 | Phạm vi form | Bỏ Chi nhánh, Số hóa đơn đầu vào và Mã đặt hàng nhập vì chưa có nghiệp vụ đặt hàng nhập. | CONFIRMED |
| IMP2-D02 | Người và ngày | Người tạo tự động, người nhập mặc định người tạo; chọn nhân viên đang hoạt động; ngày nhập mặc định hiện tại theo giờ shop. | CONFIRMED |
| IMP2-D03 | Mã phiếu | Tự sinh khi lưu lần đầu, duy nhất và bất biến; mở form chưa sinh chứng từ. | CONFIRMED |
| IMP2-D04 | Nhà cung cấp | Tìm theo mã/tên/điện thoại; chọn một NCC đang hoạt động; cho đổi NCC khi phiếu tạm. | CONFIRMED |
| IMP2-D05 | Tạo NCC tại chỗ | Dấu + mở modal NCC dùng chung, lưu xong chọn NCC mới và giữ dữ liệu phiếu. | CONFIRMED |
| IMP2-D06 | Tìm hàng | F3 focus, tìm mã/tên/barcode không dấu; chỉ hàng đang kinh doanh, mỗi đơn vị bán có mã riêng. | CONFIRMED |
| IMP2-D07 | Kết quả gợi ý | Hiện ảnh, mã, tên, đơn vị, giá nhập tham khảo và tồn quy đổi; Khách đặt chưa có nguồn thì hoãn, không hiển thị 0 giả. | CONFIRMED |
| IMP2-D08 | Thêm hàng | Chọn kết quả tạo dòng số lượng 1; trùng cùng SKU và đơn vị tăng số lượng, không ghi đè giá/giảm giá đang nhập. | CONFIRMED |
| IMP2-D09 | Đơn vị | Chọn đơn vị đã cấu hình; khác đơn vị là dòng riêng, quy về cùng tồn vật lý; không tự sửa hệ số. | CONFIRMED |
| IMP2-D10 | Thêm SKU | Dấu + cạnh tìm kiếm mở form hàng hóa dùng chung, lưu xong thêm đơn vị cơ bản; chưa nhập tồn ở form SKU. | CONFIRMED |
| IMP2-D11 | Thao tác dòng | Sửa số lượng, đơn giá, giảm giá, ghi chú; xóa dòng; thành tiền chỉ đọc; thay đổi cập nhật tổng ngay. | CONFIRMED |
| IMP2-D12 | Số lượng | Dương, đúng độ chính xác đơn vị; hệ số quy đổi dương, chụp snapshot khi hoàn thành; không nhập âm hay 0. | CONFIRMED |
| IMP2-D13 | Đơn giá mặc định | Lấy giá nhập cuối hợp lệ theo đơn vị (quy từ đơn vị cơ bản); nếu chưa có thì để trống, không lấy giá bán hay 0 giả. | CONFIRMED |
| IMP2-D14 | Hàng tặng | Đơn giá 0 được nhập rõ ràng; không coi là giá chưa nhập; giá âm không hợp lệ. | CONFIRMED |
| IMP2-D15 | Độ chính xác tiền | Đơn giá/giá vốn lưu decimal tối thiểu 6 chữ số thập phân; chứng từ VND làm tròn từng thành tiền đến đồng gần nhất, half-up; không dùng float. | CONFIRMED |
| IMP2-D16 | Giảm giá dòng | Cho nhập VND trên cả dòng hoặc %, % tính trên số lượng × đơn giá; không vượt tiền dòng, không âm. | CONFIRMED |
| IMP2-D17 | Thành tiền dòng | Làm tròn tiền gốc dòng; trừ giảm giá dòng đã làm tròn; tổng tiền hàng là tổng thành tiền sau giảm giá dòng. | CONFIRMED |
| IMP2-D18 | Giảm giá toàn phiếu | Cho VND hoặc %, tính trên tổng tiền hàng sau giảm dòng; không vượt tổng, không âm; tổng 0 chỉ giảm 0. | CONFIRMED |
| IMP2-D19 | Cần trả NCC | Tổng tiền hàng − giảm giá toàn phiếu; không gồm chi phí vận chuyển/thuế riêng chưa chốt; không đồng nhất nợ toàn NCC. | CONFIRMED |
| IMP2-D20 | Phân bổ giảm giá phiếu | Phân bổ theo thành tiền dòng sau giảm dòng; làm tròn xuống từng phần, phân dư theo phần lẻ lớn nhất, hòa theo ID dòng; tổng phân bổ khớp tuyệt đối. | CONFIRMED |
| IMP2-D21 | Giá trị nhập kho | Giá trị ròng dòng = thành tiền − giảm toàn phiếu phân bổ; không trừ tiền thanh toán/chiết khấu thanh toán. | CONFIRMED |
| IMP2-D22 | Số lượng nhập kho | Số lượng cơ bản = số lượng nhập × hệ số; cộng theo SKU vật lý; không nhân bản tồn theo đơn vị. | CONFIRMED |
| IMP2-D23 | Giá vốn | Bình quân gia quyền di động trên tồn và giá trị nhập ròng theo SKU; tồn cũ 0 thì giá vốn = giá trị nhập / lượng cơ bản nhập. | CONFIRMED |
| IMP2-D24 | Tồn âm | Chặn hoàn thành toàn phiếu nếu có SKU tồn âm tại thời điểm ghi sổ; chính sách định giá tồn âm tiếp tục Pending. | CONFIRMED |
| IMP2-D25 | Giá nhập cuối | Giá ròng sau giảm dòng và giảm toàn phiếu trên lượng cơ bản của lần nhập; một phiếu nhiều đơn vị cùng SKU dùng bình quân của phiếu; phiếu đã hoàn thành mới cập nhật. | CONFIRMED |
| IMP2-D26 | Hàng miễn phí và giá nhập cuối | Giá ròng 0 hợp lệ, có thể cập nhật giá nhập cuối về 0; không coi là thiếu nguồn. | CONFIRMED |
| IMP2-D27 | Ngày ghi nhận | Tách ngày nhập và thời điểm ghi sổ thực tế; không cho ngày nhập tương lai; hoàn thành theo thứ tự ghi sổ, không hồi tố giá vốn; nhập lùi ngày trước kỳ đã khóa/đã phát sinh biến động SKU thì chặn, chính sách hồi tố Pending. | CONFIRMED |
| IMP2-D28 | Tiền trả NCC | Mặc định 0; cho trả một phần/toàn bộ, 0 ≤ tiền trả ≤ cần trả; phương thức tiền mặt/chuyển khoản nếu trả >0. | CONFIRMED |
| IMP2-D29 | Tính vào công nợ | Hiển thị nợ tăng thêm = cần trả − tiền trả (số dương hoặc 0), không có toggle bỏ qua công nợ; nguồn ảnh có số âm theo quy ước hiển thị khác. | CONFIRMED |
| IMP2-D30 | Sổ công nợ và Sổ quỹ | Ghi một khoản nợ tăng theo cần trả và một khoản giảm theo tiền thực trả nếu >0; liên kết một phiếu chi duy nhất, 0 không tạo phiếu chi. | CONFIRMED |
| IMP2-D31 | Lưu tạm | Có ít nhất một dòng; cho thiếu NCC/đơn giá nhưng không lưu dữ liệu sai định dạng; không ghi tồn, giá vốn, giá nhập cuối, công nợ hay Sổ quỹ. | CONFIRMED |
| IMP2-D32 | Hoàn thành | Bắt buộc NCC hoạt động, ít nhất một dòng hợp lệ, mọi giá đã nhập (0 hợp lệ), số lượng/đơn vị/giảm/tiền trả hợp lệ; preview và xác nhận. | CONFIRMED |
| IMP2-D33 | Nhất quán | Ghi phiếu, tồn, thẻ kho, giá vốn/giá nhập cuối, công nợ, phiếu chi cùng thành công hoặc cùng thất bại; chống hoàn thành trùng. | CONFIRMED |
| IMP2-D34 | Phiếu hoàn thành | Khóa thông tin nghiệp vụ, chỉ sửa ghi chú có quyền và audit như IMP-001; hủy phiếu đã nhập Pending. | CONFIRMED |
| IMP2-D35 | Rời trang | Có thay đổi chưa lưu thì cảnh báo; lỗi lưu giữ dữ liệu, không báo thành công giả; thành công mở chi tiết phiếu đã lưu. | CONFIRMED |
| IMP2-D36 | Import XLSX | Mẫu riêng có mã đơn vị hàng, số lượng, đơn giá, loại/giá trị giảm giá dòng, ghi chú; file mẫu KiotViet và UI picker Pending. | CONFIRMED |
| IMP2-D37 | Kiểm tra import | Preview, kiểm toàn file và lỗi từng dòng, không áp nếu có lỗi; giá 0 khác trống; mã không tồn tại không tự tạo SKU; import chỉ sửa bản nháp. | CONFIRMED |
| IMP2-D38 | Trùng import | Trùng mã đơn vị trong file báo lỗi; trùng dòng đang có cho chọn ghi đè dòng hoặc bỏ qua (preview trước); không tự cộng dẫn đến nhập trùng. | CONFIRMED |
| IMP2-D39 | Tổng ở danh sách | Cần trả NCC là giá trị phiếu sau giảm giá, trước thanh toán; nợ còn lại của riêng phiếu không mặc định suy ra nợ NCC; hàng tổng chỉ cộng RECEIVED phù hợp lọc, không cộng DRAFT/CANCELLED; tổng số lượng theo đơn vị hiển thị, không gọi là số vật lý chung. | CONFIRMED |
| IMP2-D40 | Điều khiển chưa rõ | Grid, bốn icon toolbar, popup chọn giá/giảm giá, UI thanh toán/import/xác nhận và mẫu thực tế giữ Pending; không bật chức năng chưa xác minh. | CONFIRMED |
| IMP2-D41 | Phân quyền | Tách quyền tạo/lưu tạm/hoàn thành/xem giá vốn/thanh toán; mã quyền và quỹ/tài khoản cụ thể Pending; không cho client vượt quyền. | CONFIRMED |
| IMP2-D42 | Chi phí và hậu kiểm | Chi phí nhập ngoài giá hàng, thuế/hóa đơn, hồi tố, trả hàng, hoàn tiền và hủy completed chưa chốt; không tự tính hoặc giả lập phát sinh. | CONFIRMED |

## 6. Hợp đồng dữ liệu logic (đề xuất kỹ thuật, không phải API)

Receipt: id, code, status, creatorId, receiverId, supplierId nullable ở draft, receiptAt (ngày nhập), postedAt (thời điểm ghi sổ), note, discountType/Value, merchandiseTotal, receiptDiscount, payable, paid, paymentMethod, version, operationId. Line: lineId, physicalSkuId, sellUnitId, qty, factorSnapshot, unitPurchasePrice nullable ở draft, lineDiscountType/Value, gross, lineDiscountAmount, net, allocatedReceiptDiscount, landedNet, baseQty, note. Ledger: sourceReceiptId, movementType, signedAmount, postedAt; cashVoucherId chỉ nếu paid >0. Không dùng tên/mã hiển thị làm khóa; snapshot mã/tên, đơn vị, factor và các tiền khi posted. DRAFT lưu null thật, không thay giá thiếu bằng 0. Các giới hạn số/precision qty, concurrency/schema và RBAC là Technical Design Pending.

## 7. Công thức tiền và tồn — baseline chức năng

Ký hiệu round là half-up VND; phép tính decimal, không binary float. Với dòng i: G_i = round(q_i × p_i); L_i = round(giảm VND cả dòng hoặc G_i × %/100); N_i = G_i − L_i. Kiểm tra 0 ≤ L_i ≤ G_i. T = Σ N_i. H = round(giảm phiếu VND hoặc T × %/100), 0 ≤ H ≤ T. P = T − H. Nếu T = 0 thì H = 0, mọi A_i = 0; nếu T >0, phân bổ A_i từ H × N_i/T, floor và trao dư theo fractional remainder giảm dần, tie theo ID ổn định, không vượt N_i. V_i = N_i − A_i; Σ V_i = P. Không áp dụng chi phí/thuế riêng chưa chốt. Tiền thanh toán M phải là VND nguyên, 0 ≤ M ≤ P, nợ tăng P−M.

Theo từng SKU vật lý s, Q_in = Σ(q_i × factor_i), V_in = Σ V_i trên các dòng SKU s. Tồn sau = Q_old + Q_in. Giá vốn mới = (Q_old × C_old + V_in)/(Q_old+Q_in), khi Q_old ≥0 và Q_in>0. Nếu Q_old=0 không sử dụng C_old thiếu; Q_old>0 mà C_old thiếu thì chặn posting, không giả 0. Nếu Q_old<0 thì block toàn phiếu (D24; chờ chính sách định giá tồn âm). Giá nhập cuối = V_in / Q_in; lưu precision, quy đổi đơn vị khi hiển thị; không tính lại phiếu cũ khi đổi giá hoặc hệ số. Giá vốn nội bộ giữ độ chính xác tối thiểu 6 decimal; lưu giá trị nhập ròng thực tế để đối soát sai số và chốt precision/giới hạn số tại Technical Design. Không tự thay giá bán. Ngày nhập lùi trước biến động liên quan/kỳ khóa không tự replay; chi tiết kỳ khóa và mốc kiểm tra cần thiết kế.

**Ví dụ 1:** A nhập 10 × 100.000, giảm dòng 100.000 → 900.000. B nhập 5 × 200.000, giảm 0 → 1.000.000. T=1.900.000; H=190.000; A_A=90.000, A_B=100.000; V_A=810.000, V_B=900.000; P=1.710.000. Trả 600.000 → nợ tăng 1.110.000. Ledger +1.710.000 và −600.000; một phiếu chi 600.000. Với A tồn 20 giá vốn 75.000, nhập 10 đơn vị cơ bản → giá vốn (1.500.000+810.000)/30=77.000; giá nhập cuối A=81.000.

**Ví dụ 2:** Một thùng 12 đơn vị giá 120.000 và 3 đơn vị lẻ giá 12.000, không giảm: Q_in=15, V_in=156.000, giá nhập cuối cơ bản=10.400. Tồn tăng 15, không tăng thêm tồn riêng cho thùng. Hàng giá 0 và số lượng dương hợp lệ; nếu phiếu chỉ toàn giá 0 thì P=M=0, không tạo phiếu chi và không cần bút toán nợ 0. Quy tắc ghi chứng từ 0 chi tiết tiếp tục Pending.

## 8. Luồng thực hiện

1. Mở mới → tìm hàng/chọn NCC hoặc tạo từ modal → chọn đơn vị → nhập số lượng/giá/giảm → tổng tự tính. Các dữ liệu chưa đủ biểu diễn null và cảnh báo, không cho hoàn thành.
2. Lưu tạm → xác thực cấu trúc, ít nhất một dòng → cấp code nếu chưa có → lưu DRAFT → mở chi tiết. Không phát sinh inventory/financial. Mở lại draft từ IMP-001 dùng cùng form; kiểm tra SKU/NCC/đơn vị trước hoàn thành. Hành vi giữ hay đổi giá khi đổi đơn vị trên dòng cũ cần xác nhận UI.
3. Hoàn thành → validate toàn bộ (bao gồm quyền và dữ liệu mới nhất) → preview số lượng, tiền, nợ → xác nhận → kiểm tra phiên bản và tồn → ghi transaction có operationId → nhận RECEIVED → mở chi tiết. Nếu bất kỳ bước ghi lỗi, rollback, không có biến động hoặc bút toán rời rạc. Phương án giao dịch xuyên dịch vụ là thiết kế kỹ thuật Pending; không triển khai trước khi chứng minh invariant.
4. Import → tải mẫu → đọc file → preview theo từng hàng và lỗi → xác nhận quy tắc xung đột → áp vào draft đang mở; không tự lưu/hoàn thành. Kiểm file type/size, không chạy macro hoặc formula; mapping code theo đơn vị, đọc mã dạng chuỗi giữ số 0. Giới hạn file và mẫu chính thức Pending.
5. Thoát/đổi màn → nếu dirty thì hỏi bỏ thay đổi, nếu không thì thoát. Lỗi quyền, hết phiên, duplicate submit, xung đột và timeout có thông báo rõ; bảo toàn dữ liệu khi an toàn, không ghi đè âm thầm.

## 9. Tiêu chí nghiệm thu và kiểm thử thiết kế

Các AC/TC nằm trong file [purchase-receipt-create-ac-tc.md](../../../06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md); đây là test design, chưa chạy ứng dụng. Expected result theo D01–42 đã xác nhận; các kịch bản phụ thuộc API, RBAC, Sổ quỹ, tồn âm và hồi tố chưa thể nghiệm thu. Kiểm thử baseline không được đánh dấu pass.

## 10. Pending và điều kiện phát hành

Ảnh thiếu, icon, popup, Excel mẫu, nguồn giá gợi ý thực tế, chính sách tồn âm/hồi tố, landed cost/thuế, thanh toán vượt nợ/hoàn tiền, return/cancel, RBAC, quỹ, ledger, nguồn list totals, API và kiểm thử tích hợp vẫn mở. D01–42 đã xác nhận. Chưa bật posting cho đến khi hợp đồng kỹ thuật và liên module được nghiệm thu. D39 bổ sung nguồn chuẩn cho danh sách; xem ghi chú tích hợp trong IMP-001. Không thay đổi nghiệp vụ NCC đã chốt.


## 11. Giới hạn và đối soát liên module

- D16–21: giảm giá dòng tính trên tổng dòng, không phải đơn giá; giảm giá toàn phiếu được phân bổ theo tỷ trọng thành tiền đã giảm. Giá nhập ròng và giá vốn không giảm thêm theo khoản trả tiền/chiết khấu thanh toán. Chi phí ngoài phiếu, thuế, hoàn tiền chưa nằm trong công thức này.
- D08: tăng số lượng khi chọn lại cùng SKU và đơn vị, giữ loại/giá trị giảm giá đã nhập; quy tắc xử lý khi giá trị cố định trở nên không hợp lệ sau khi sửa số lượng cần thông báo, không tự điều chỉnh im lặng. Chi tiết hành vi đổi đơn vị trên dòng có giá/giảm đã nhập vẫn Pending.
- D25: một phiếu có nhiều dòng đơn vị của cùng SKU dùng tổng giá trị nhập ròng chia tổng lượng cơ bản, không chọn tùy ý dòng cuối. Giá nhập cuối được ghi theo lần post hợp lệ; giá 0 hợp lệ, null là chưa có nguồn. Pricing chỉ đọc kết quả, không tự đổi giá bán.
- D27: ngày nhập dùng lọc danh sách, tách thời điểm post và thứ tự ledger. Không post ngày tương lai hoặc lùi trước biến động liên quan; định nghĩa kỳ khóa, quyền nhập lùi và xử lý hồi tố vẫn Pending. Không replay tự động.
- D29–30: nợ tăng thêm của phiếu = P−M, không phải số dư toàn NCC. Ledger ghi +P và −M khi có giá trị thực, một phiếu chi liên kết nếu M>0; chi tiết bút toán nợ giá trị 0, mã quỹ/tài khoản, đối soát và hủy vẫn Pending. Không tạo thêm phiếu chi từ việc hiển thị hoặc tổng hợp.
- D39: Cần trả NCC trên danh sách là P, trước thanh toán, không phải số dư nợ hiện tại hoặc nợ còn lại của riêng phiếu. Hàng tổng cộng các RECEIVED trong toàn bộ tập lọc (không chỉ trang), loại DRAFT/CANCELLED. Các tổng lượng trộn đơn vị chỉ là tổng số lượng theo dòng hiển thị, không phải tổng tồn vật lý.
- D24 và D42: không tự sửa tồn âm qua nhập hàng, không bật hủy RECEIVED, không tự triển khai Trả hàng nhập; kiểm soát tồn âm toàn phiếu là quy tắc an toàn tạm thời đã xác nhận, không phải giải pháp định giá tồn âm.
- D40 và D41 xác nhận giữ phần chưa rõ ở Pending và tách quyền ở mức nghiệp vụ, không phải duyệt mọi thao tác hay ma trận quyền chi tiết. Các quy tắc half-up, độ chính xác, khóa ổn định và allocation phải được xác minh tại Technical Design bằng kiểm thử thực tế.

Xem [Final Review Nhập hàng](../../../07-management/reviews/purchase-receipt-final-review-v1.0.md), [Danh sách phiếu](SCR-PUR-IMP-001.md), [Dependency Register](../../../07-management/dependency-register.md).
