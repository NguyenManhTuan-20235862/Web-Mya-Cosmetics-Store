# SCR-ORD-RET-002 — Tạo phiếu trả hàng theo hóa đơn

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Phiên bản:** v0.2 — đặc tả giao diện và luồng đã xác nhận; chưa chốt đầy đủ hợp đồng ghi nhận. Ngày 04/12/2026.  
**Nguồn:** 6 ảnh người dùng gửi và mô tả từng ảnh; hai câu trả lời xác nhận sau ảnh và đính chính trực tiếp rằng ảnh 5 và 6 là hai giao dịch khác nhau (04/12/2026). Kế thừa 77 quyết định SRET-D01–77, không tạo thêm một vòng quyết định đã duyệt giả định.

## 1. Phạm vi và trạng thái

| Mức | Ý nghĩa |
|---|---|
| CONFIRMED | Người dùng trực tiếp xác nhận hoặc quyết định D01–77 đã được duyệt. |
| OBSERVED | Thành phần nhìn thấy trong ảnh; không khẳng định hành vi chưa thao tác. |
| PROPOSED | Diễn giải kỹ thuật/UI để người dùng rà soát; chưa duyệt riêng. |
| PENDING | Thiếu hợp đồng, dữ liệu hoặc quyết định; không bật chức năng ghi nhận liên quan. |

Trả hàng bán thuộc Đơn hàng, không phải trả hàng nhập. Một cửa hàng, một kho; không tích hợp đối tác giao hàng; loại bỏ Kênh bán ở màn Trả hàng theo baseline danh sách. Luồng chính: Theo hóa đơn. Trả nhanh, Hoàn tiền riêng, Chuyển hoàn vẫn Pending. Hàng đổi xuất hiện và được người dùng mô tả nhưng hợp đồng chứng từ và quyết toán chênh lệch chưa chốt.

## 2. Bản đồ ảnh tham chiếu

| Ảnh | Nội dung | Căn cứ |
|---|---|---|
| 1 | Modal Chọn hóa đơn trả hàng; tìm và chọn một hóa đơn; Trả nhanh ở footer | CONFIRMED mở popup trước; OBSERVED UI |
| 2 | Tab Trả hàng 1, vùng hàng trả, F7 hàng đổi, panel tiền, tham chiếu hóa đơn | CONFIRMED chọn nguồn mở màn; OBSERVED UI |
| 3 | Số lượng mặc định 0, nút ± và mẫu 0 / 8, 0 / 1, 0 / 15 | CONFIRMED giới hạn lượng mua; kế thừa D47–49 giới hạn còn được trả |
| 4 | Đã chọn hàng trả; 16 đơn vị, 759.000 đ; chọn phương thức hoàn | CONFIRMED nhập lượng; OBSERVED số tiền, phương thức |
| 5 | Thêm hàng đổi qua F7, một hàng 39.000 đ; chênh lệch 720.000 đ; checkbox Giao hàng | CONFIRMED có hàng đổi; OBSERVED giá và chênh lệch; giao dịch độc lập với ảnh 6 |
| 6 | Print preview HÓA ĐƠN TRẢ HÀNG, 759.000 đ; Print/Cancel | CONFIRMED cả hai lựa chọn phiếu đã hoàn tất; ảnh minh họa in của một giao dịch khác, không dùng đối chiếu số tiền ảnh 5 |

## 3. Modal chọn hóa đơn

- Trigger + Trả hàng từ RET-001. Modal overlay, tiêu đề Chọn hóa đơn trả hàng, nút đóng X. Chỉ một hóa đơn nguồn mỗi phiếu theo hóa đơn; không gộp nhiều nguồn trong phiên bản này (phạm vi đề xuất, chưa duyệt mở rộng).
- Cột trái: tìm theo mã hóa đơn, mã vận đơn bán, khách hàng hoặc điện thoại, mã hàng, tên hàng; ngày bắt đầu/kết thúc. Ảnh thấy ngày bắt đầu 04/11/2026, kết thúc trống; không mặc định chính sách 30 ngày. Cột phải: Mã hóa đơn, Thời gian, Nhân viên, Khách hàng, Tổng cộng, nút Chọn. Mã hóa đơn có dạng liên kết; việc mở chi tiết từ modal chưa xác minh. Ảnh sắp theo thời gian giảm dần, 7 dòng, 30 hóa đơn, có đầu/cuối/trước/sau/trang; không chốt 7 là page size cố định.
- Đề xuất tái sử dụng tìm kiếm chung (không dấu, AND giữa trường khác nhau) và quyền xem hóa đơn; lọc nguồn đủ điều kiện và kiểm lại ngay trước ghi nhận. Điều kiện theo trạng thái giao hàng/COD, thời hạn được trả, chỉ tiêu ngày mặc định, debounce, phân trang, empty/loading/error: PROPOSED/PENDING. Không coi hóa đơn đã hủy hoặc nguồn không đủ dữ liệu là được trả mặc định. Nút Trả nhanh: Pending, không mở luồng giao dịch. Đóng modal không tạo chứng từ (đề xuất an toàn).

## 4. Workspace lập phiếu

| Vùng | Nội dung và hành vi |
|---|---|
| Thanh trên | Tìm hàng trả (F3), barcode icon, tab Trả hàng 1 bên cạnh tab Hóa đơn; tên tab quan sát. Nút X, + và icon chung tái sử dụng nếu phù hợp; chính sách nhiều tab trả/khôi phục chưa duyệt. |
| Trên trái | Danh sách dòng hóa đơn nguồn; STT, xóa, mã, tên, số lượng chọn/giới hạn, giá, thành tiền, menu ba chấm; icon i quan sát. |
| Dưới trái | F7 Tìm hàng đổi và barcode icon; vùng hàng mua thay thế, độc lập với danh sách trả; ghi chú chung cuối vùng. |
| Phải | Người nhận/nhân viên hiện tại, ngày giờ, khách nguồn, mã hóa đơn và người bán nguồn, tổng giá gốc hàng mua, tổng tiền hàng trả, giảm giá, phí trả, cần trả khách, tiền trả khách, phương thức, tài khoản ngân hàng, nút TRẢ HÀNG. |

### 4.1 Dòng trả

Nguồn bắt buộc theo D46; lưu invoiceId và sourceLineId, không chỉ SKU. Số lượng chọn khởi đầu 0 như ảnh. Người dùng chọn trực tiếp hoặc ±, giá trị trên là số lượng trả; mẫu dưới là số lượng đã mua theo giải thích của người dùng. Giới hạn nghiệp vụ thực tế còn phải giảm lượng đã trả hợp lệ trước theo D47–48. Đề xuất hiển thị thêm lượng còn được trả khi khác lượng mua ban đầu; cách trình bày chưa duyệt. Không cho giá trị âm, vượt giới hạn hoặc sai precision UOM. Tôn trọng đơn vị/hệ số nguồn; không gộp các dòng gốc khác nhau dù cùng SKU. F3 đề xuất chỉ tìm trong danh sách nguồn, không thêm SKU ngoài hóa đơn. Xóa dòng khỏi bản lập chỉ tác động bản nháp; menu ghi chú/chi tiết và icon i chưa có ảnh thao tác cụ thể. Giá trả hiển thị theo snapshot giá gốc ròng D50; không tự dùng giá hiện tại hoặc cho nhập mức vượt giá trị nguồn. Chính sách giảm thêm, chỉnh giá và phí chưa duyệt. Thành tiền tính theo lượng chọn; 0 không phát sinh dòng nghiệp vụ; yêu cầu ít nhất một dòng dương khi hoàn tất là đề xuất kiểm tra.

### 4.2 Các chỉ số bên phải

- Tổng giá gốc hàng mua: ảnh là tổng của lượng đang chọn (khởi đầu 0, khi chọn 16 hiển thị 759.000). Công thức gross/net khi có giảm giá nguồn chưa xác minh, không đồng nhất hai chỉ số.
- Tổng tiền hàng trả: giá trị trả theo D50–53; tiền giảm giá toàn phiếu và phí trả có ô, ví dụ bằng 0. Không kích hoạt điều chỉnh chưa có hợp đồng (D68). VAT/thu khác không tự suy ra từ ảnh.
- Cần trả khách: nghĩa vụ dự kiến; Tiền trả khách là số nhập/xác nhận thực chi, không phải chứng minh tiền đã chuyển. Khi không đổi hàng, D60–65 điều chỉnh công nợ chính hóa đơn nguồn trước, rồi hoàn tiền trong cap tiền thực thu còn hoàn được. Nếu chưa hoàn, theo dõi nghĩa vụ còn lại. Không tự phát sinh phiếu chi chỉ vì UI điền tiền.
- Người tạo audit bất biến, người nhận trả theo quyền. Khách và hóa đơn nguồn giữ liên kết; quy tắc đổi khách, đổi ngày, chọn người nhận trên màn lập cần chốt thêm. Ảnh có icon kênh bán nhưng không đưa chức năng vào phạm vi RET. Không sao chép dữ liệu liên hệ thật trong ví dụ kiểm thử.

## 5. Hàng đổi — phạm vi UI xác nhận, hợp đồng tài chính Pending

F7 mở vùng tìm hàng mua thay thế. Ảnh có một dòng mua, số lượng 1, giá 39.000; có xóa, +, menu. Dữ liệu mua phải tách khỏi dòng trả và không dùng đơn giá/cost trả để ghi bán mới. Đề xuất tái sử dụng tìm và giá bán hợp lệ, đơn vị, số lượng và RBAC từ Hóa đơn; giao hàng của phần mua có checkbox, không tích hợp đối tác, mốc xuất kho giao hàng là Đã lấy hàng (DEL-D54).

| Giá trị ảnh 5 | Số tiền |
|---|---:|
| Tổng tiền trả | 759.000 |
| Tổng tiền mua | 39.000 |
| Cần trả khách | 720.000 |

Chênh lệch minh họa = 759.000 − 39.000 = 720.000 đồng (không có phí/giảm giá thêm). Không suy ra đây là số thực chi, không mặc định cấn trừ hàng đổi trước công nợ gốc. **Đính chính đã xác nhận:** ảnh 5 và ảnh 6 là hai giao dịch khác nhau. Ảnh 6 chỉ minh họa chức năng in phiếu trả hàng (759.000 đồng); không phải bản in của giao dịch đổi hàng ở ảnh 5. Không có sai lệch số tiền cần đối soát giữa hai ảnh. Vấn đề đối chiếu ảnh đã đóng; hợp đồng hạch toán hàng đổi vẫn Pending vì chưa có xác nhận độc lập về cách ghi nhận chứng từ, tiền và tồn kho. Người dùng đã xác nhận hoàn tất phiếu dù hủy in.

Các kịch bản cần quyết định riêng: R lớn hơn M (shop trả phần chênh), R bằng M (không chuyển tiền), R nhỏ hơn M (khách trả thêm); hóa đơn cũ còn nợ, tiền đã hoàn trước, cọc/COD; tách phiếu trả và hóa đơn mua mới hay cùng một giao dịch điều phối; cách cấn trừ và ghi nhận doanh thu tiền thực thu, phiếu thu/chi, liability; lỗi khi một vế thành công, chống ghi trùng; giao hàng phần mua, điều kiện nhập lại phần trả. **Chưa bật commit hàng đổi** trước khi chốt hợp đồng. Không tạo dòng tiền giả bằng toàn bộ 759.000 và 39.000 chỉ để cân sổ, hoặc tự coi 720.000 là giảm doanh thu khi chưa phân bổ được các khoản đủ điều kiện. Không trừ tồn bù trực tiếp theo SKU; mỗi nghiệp vụ thực tế cần trace riêng.

## 6. Tồn kho và hoàn tiền (kế thừa D46–70)

- Khi mở modal, tạo tab, sửa lượng hoặc hàng đổi nháp: không nhập/xuất kho, không tạo chứng từ tài chính. Khi thực nhận hàng đủ điều kiện và đã xuất kho trước đó: restock đúng lượng, cost lịch sử của sự kiện xuất, bình quân theo Inventory. Hàng đã mở/hỏng/hết hạn không tự nhập tồn có thể bán; cách quản lý riêng Pending. Không tự đổi giá bán, giá nhập cuối hoặc dữ liệu lịch sử. Thiếu cost, tồn âm, xuất nhiều sự kiện chưa có allocation: chặn ghi kho trong tình huống chưa đủ hợp đồng.
- Với trả theo hóa đơn không đổi hàng, không phí/COD: `Qmax = QsoldEligible − QreturnedPosted`; tiền trả từng lần theo phần giá ròng lịch sử và làm tròn lũy kế D51. `O = min(R,D)` với D là công nợ còn lại của hóa đơn gốc, `F = R − O`, số thực chi mới không vượt nghĩa vụ còn lại và thực thu còn hoàn được. Không cấn hóa đơn khác. Ví dụ giá trị hóa đơn 1.000.000, thu 700.000, nợ 300.000, trả 400.000: cấn 300.000, nghĩa vụ hoàn 100.000. Chỉ thực chi đủ điều kiện 100.000 mới giảm doanh thu tiền hàng thực thu; không trừ thêm 300.000. Xem BR-SRET-05–15.
- Phương thức quan sát gồm Tiền mặt, Chuyển khoản, Thẻ, Ví; phạm vi đã duyệt D62 chỉ Tiền mặt/Chuyển khoản. Thẻ/Ví không bật. Dropdown tài khoản/Thêm tài khoản tái sử dụng phạm vi Hóa đơn, xác thực giao dịch, form và tài khoản nguồn/đích cần chốt. Không mặc định trường tiền đã điền là xác nhận thực chi. Trạng thái phiếu độc lập tình trạng thanh toán.

## 7. Hoàn tất và in

1. Người dùng nhấn TRẢ HÀNG; kiểm tra nguồn, quyền, số lượng lũy kế, giá trị, tình trạng hàng, tiền và các cổng nghiệp vụ. Trạng thái chưa đủ điều kiện không được giả hoàn tất.
2. Ghi nhận thành công trước khi mở print preview. Cơ chế commit, rollback từng sự kiện, voucher, state machine, mã phiếu và retry là hợp đồng kỹ thuật cần chốt; kế thừa D70 chống trả/nhập kho/hoàn tiền lặp. Khi lỗi ghi nhận, không mở bản in thành công và giữ dữ liệu để xử lý (đề xuất).
3. Người dùng xác nhận rõ: **Print hoặc Cancel đều không thay đổi việc phiếu trả hàng đã hoàn tất.** Không tạo thêm phiếu, xuất/nhập kho, chi tiền do in. In lại từ danh sách kế thừa D76; không hủy phiếu do hủy in hoặc lỗi thiết bị. Chưa có bằng chứng về lỗi in thực tế nhưng nguyên tắc tách in khỏi giao dịch được áp dụng như đề xuất kỹ thuật.
4. Mẫu in quan sát có tên cửa hàng, ngày, tiêu đề HÓA ĐƠN TRẢ HÀNG, khách, người bán, dòng tên/đơn giá/SL/thành tiền, tổng hàng trả và tiền trả khách. Đề xuất dùng cấu hình Mya, mã phiếu/mã hóa đơn nguồn, ẩn PII không cần; kích thước giấy, mẫu chính thức, chứng từ hàng đổi Pending.

## 8. Trạng thái, quyền và cổng phát hành

Giữ Đang xử lý/Đã trả/Đã hủy từ RET-001; không đồng nhất Đã trả với đã hoàn tiền đầy đủ hoặc hàng đã nhập kho đủ. Điều kiện chuyển trạng thái cụ thể, hủy phiếu đã hoàn, hủy nháp có sự kiện, lỗi hàng đổi, partial refund, nguồn giao hàng/COD, VAT/phí/thu khác, Giá nhập lại UI, mẫu in/xuất, quyền theo vai trò vẫn Pending. Tách quyền xem nguồn, lập phiếu, chỉnh giá, nhận hàng, xem cost, hoàn tiền, hủy, in. Kiểm quyền phía server; không mở endpoint posting chỉ vì UI hoàn thiện. Những hạng mục chưa đủ điều kiện không được coi là đã triển khai.

## 9. Kịch bản nghiệm thu (chưa chạy)

Xem bảng bổ sung AC-SRET-46–57 / TC-SRET-46–57 trong [AC/TC](../../../06-testing/don-hang/tra-hang/sales-return-ac-tc.md). Kịch bản có nhãn Pending là release gate chứ không phải tính năng đã nghiệm thu.

## 10. Tham chiếu

[RET-001](SCR-ORD-RET-001.md) · [Reference 6 ảnh](../../../01-reference-analysis/don-hang/tra-hang/create-reference-notes.md) · [BR](../../../04-business-rules/sales-return-rules.md) · [Flow](../../../05-user-flows/don-hang/tra-hang/sales-return-flow.md) · [Dependency](../../../07-management/dependency-register.md) · [Review tổng hợp](../../../07-management/reviews/sales-return-consolidated-review-v0.2.md)

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff có `sales_return.view` chỉ xem phiếu trả từ hóa đơn mình có quyền xem; nhận hàng khách trả tại quầy hoặc từ đơn đã giao cần `sales_return.create`. Giữ điều kiện đối soát COD của đơn giao. Ghi nhận trả cập nhật tồn và nghĩa vụ hoàn như Admin, gửi lặp không ghi lần hai. Chưa hoàn hết hiện “Chờ Admin hoàn tiền”, Admin lọc được; hoàn tiền và xuất phiếu trả chỉ Admin. Staff có `invoice.print` in được phiếu đúng phạm vi. Không thêm trả nhanh không hóa đơn.

## Quyết định chặng 174 — 28/12/2026 (ưu tiên các mô tả Pending cũ tương ứng)

Theo [ADR 0024](../../../../docs/adr/0024-stage-174-exchange-quick-return.md), mở F7 hàng đổi từ một hóa đơn nguồn và Trả nhanh chỉ Admin. Vùng tiền hiển thị giá trị hàng trả → nợ gốc được cấn → phần bù hóa đơn mới → số phải thu/hoàn thực tế. Hàng đổi bán tại quầy, giữ khách nguồn, không bán thiếu, không vượt tồn. Staff được nhận trả không được hoàn tiền; còn dư hiện Chờ Admin hoàn tiền. Nguồn giao chỉ đổi sau đối soát COD. Hai chứng từ liên kết và cùng transaction; in lại không tạo sự kiện mới. Trả nhanh nhập hàng, giá hoàn, lý do, phương thức và quỹ; chỉ Admin, không hóa đơn, không đổi và không tự cấn nợ. Hàng hỏng không nhập tồn bán được. Hành vi khác giữ nguyên. Quyết định phạm vi, chưa nghiệm thu.

DEC-174-003: Cho phép trả và đổi tiếp hóa đơn sinh từ đổi; nguồn tiền gốc phải truy vết và không hoàn trùng. Hàng hỏng có lý do, ghi nhận tài chính nhưng không nhập kho bán được, không đảo cost gốc.
