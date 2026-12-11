# Đặc tả website quản lý kho và xử lý đơn hàng tham chiếu KiotViet

> **Tài liệu lịch sử (cập nhật 12/12/2026).** Đây là bản khảo sát ban đầu, không còn là nguồn nghiệp vụ. Phạm vi và quy tắc hiện hành nằm ở `docs/adr/` (bắt đầu từ ADR 0006), `docs-spec/07-management/decision-log.md` và Screen Spec trong `docs-spec/`. Các mục về Kênh bán, HĐĐT, giữ hàng và phạm vi "chưa đưa vào" dưới đây đã bị thay thế.

**Ngày khảo sát:** 21/11/2026  
**Trạng thái:** bản đặc tả đề xuất, cần chốt các quyết định ở mục 12 trước khi lập kế hoạch triển khai  
**Phạm vi khách hàng đã xác nhận:** một kho; cần chứng từ PDF và hóa đơn điện tử VAT; website nguồn đơn hàng chưa được xây dựng.

## 1. Mục tiêu và cách dùng tài liệu

Xây dựng website quản lý kho riêng, dùng KiotViet làm mẫu tham chiếu về cách tổ chức nghiệp vụ và trải nghiệm. Sản phẩm cần nhận đơn từ website bán hàng khác trong tương lai, kiểm tra và xử lý đơn, xuất hàng, theo dõi tồn kho, lập chứng từ bán/nhập dạng PDF, và chuyển dữ liệu sang nhà cung cấp hóa đơn điện tử để phát hành khi cần.

**Không đặt mục tiêu sao chép toàn bộ KiotViet.** Chỉ giữ những chức năng phục vụ chuỗi vận hành trên. Giao diện có thể quen thuộc về cấu trúc bảng, bộ lọc và biểu mẫu; không sao chép logo, hình ảnh, mã nguồn hoặc tài sản thương hiệu.

Ký hiệu trong tài liệu:

- **Quan sát:** đã nhìn thấy trong tài khoản KiotViet được cấp qua giao diện.
- **Đề xuất:** hành vi, kiến trúc hoặc phạm vi cho sản phẩm mới; không khẳng định KiotViet triển khai như vậy.
- **Chưa kiểm chứng:** cần dữ liệu, quyền truy cập hoặc quyết định bổ sung.

## 2. Kết quả khảo sát KiotViet

Tôi đã đăng nhập vào trang quản lý và mở các mục: Tổng quan; Hàng hóa → Danh sách hàng hóa; Mua hàng → Nhập hàng; Đơn hàng → Đặt hàng, Hóa đơn; Hàng hóa → Kiểm kho; màn hình Bán hàng; menu Báo cáo và Thuế & Kế toán. Tôi chỉ mở màn hình và biểu mẫu, không lưu phiếu, không thanh toán, không phát hành hóa đơn điện tử và không thay đổi dữ liệu.

| Màn hình đã quan sát | Điểm hữu ích cho sản phẩm mới |
|---|---|
| Tổng quan | Có KPI doanh thu, số hóa đơn, biểu đồ theo thời gian, hàng bán chạy và hoạt động gần đây. Sản phẩm mới chỉ cần KPI đơn chờ xử lý, đơn lỗi đồng bộ, tồn thấp và nhập/xuất hôm nay. |
| Danh sách hàng hóa | Bảng có mã hàng, tên, giá bán, giá vốn, tồn kho; tìm kiếm, lọc, sắp xếp, xuất file và phân trang. Chi tiết hàng có thông tin, thẻ kho và tồn kho. |
| Tạo hàng hóa | Có mã hàng, mã vạch, tên, nhóm, thương hiệu, ảnh, giá vốn/bán, tồn ban đầu, định mức, vị trí, đơn vị tính và thuộc tính. |
| Nhập hàng | Có danh sách phiếu với trạng thái phiếu tạm/đã nhập/đã hủy; biểu mẫu có nhà cung cấp, mã phiếu, số hóa đơn đầu vào, dòng hàng, số lượng, đơn giá, giảm giá, ghi chú, lưu tạm và hoàn thành. |
| Đặt hàng | Có danh sách với trạng thái và các bộ lọc; tài khoản khảo sát không có đơn phù hợp trong tháng nên chưa quan sát được chi tiết đơn thực tế. |
| Hóa đơn bán | Có danh sách, bộ lọc trạng thái, chi tiết khách, kênh bán, dòng hàng, tổng tiền, đã trả và lịch sử thanh toán; có thao tác in/xuất. |
| Kiểm kho | Có phiếu tạm/đã cân bằng/đã hủy; biểu mẫu cho tồn hệ thống, số thực tế, chênh lệch, giá trị lệch, ghi chú, lưu tạm và hoàn thành. |
| Bán hàng | Có chế độ bán nhanh, bán thường, bán giao hàng; chọn hàng, khách và thanh toán. Đối với hệ thống nhận đơn từ website khác, không cần tái tạo toàn bộ POS này ở bản đầu. |
| Báo cáo | KiotViet có nhiều loại báo cáo; sản phẩm mới chỉ cần báo cáo nhập–xuất–tồn, đơn hàng và hóa đơn. |
| Hóa đơn điện tử | Menu tồn tại. Tài khoản chưa được dùng để thử phát hành; luồng chi tiết dưới đây tham chiếu tài liệu chính thức. |

### Mẫu giao diện nên học

- Thanh điều hướng chính ở trên; danh sách có tiêu đề, ô tìm kiếm, các nút thao tác; bộ lọc nằm bên trái, bảng nằm bên phải.
- Bấm một dòng để mở chi tiết ngay dưới dòng giúp xem nhanh mà không mất ngữ cảnh.
- Biểu mẫu nghiệp vụ có bảng dòng hàng lớn và khu vực tổng tiền, đối tác, trạng thái, nút **Lưu tạm/Hoàn thành** rõ ràng.
- Bảng có phân trang, lựa chọn cột và trạng thái rỗng. Cần thêm nhãn điều khiển và điều hướng bàn phím tốt hơn bản tham chiếu nếu xây mới.

## 3. Phạm vi đề xuất

### 3.1 Bắt buộc cho bản đầu (P0)

1. Đăng nhập, phân quyền cơ bản, nhật ký thao tác.
2. Danh mục hàng hóa: SKU duy nhất, mã vạch tùy chọn, tên, nhóm, đơn vị tính cơ bản, giá bán, giá vốn tham khảo, ngưỡng cảnh báo, trạng thái hoạt động.
3. Một kho: tồn hiện tại, tồn khả dụng, tồn đã giữ cho đơn; thẻ kho bất biến theo từng biến động.
4. Nhà cung cấp đơn giản và phiếu nhập kho: nháp → hoàn thành/hủy; in hoặc tải PDF.
5. Kiểm kho: nhập số thực tế, tính chênh lệch, duyệt và cân bằng tồn; in/tải PDF.
6. Đơn hàng: nhận từ website nguồn theo API/webhook hoặc nhập thủ công tạm thời; danh sách, chi tiết, lọc, xử lý trạng thái, lỗi đồng bộ, đối chiếu SKU.
7. Xuất kho theo đơn đã xác nhận; hoàn/hủy đúng quy tắc để không trừ tồn hai lần.
8. Chứng từ bán/PDF: xem trước, in và tải; lưu bản chụp dữ liệu tại thời điểm lập chứng từ.
9. Tích hợp một nhà cung cấp hóa đơn điện tử hợp lệ: lập nháp, kiểm tra, phát hành, lưu mã/trạng thái và PDF/XML do nhà cung cấp trả về. Chọn nhà cung cấp trước khi triển khai.
10. Dashboard gọn và báo cáo nhập–xuất–tồn, đơn hàng, chứng từ; xuất CSV/XLSX nếu cần vận hành.

### 3.2 Nên làm sau khi P0 ổn định (P1)

- Đổi/trả hàng và hoàn một phần, liên kết phiếu trả với đơn gốc.
- Xuất hủy/hỏng, xuất dùng nội bộ với lý do và người duyệt.
- Quét mã vạch, nhập hàng/kiểm kho hàng loạt bằng file.
- Lô và hạn sử dụng **nếu** hàng hóa thật sự cần quản lý theo lô; nhóm hàng trong tài khoản tham chiếu có tên chứa ngày hết hạn nhưng điều đó chưa chứng minh yêu cầu quản lý lô.
- Công nợ nhà cung cấp/khách, nhiều mức giá, báo cáo tài chính sâu nếu khách xác nhận cần.

### 3.3 Chưa đưa vào phạm vi

Nhiều kho/chi nhánh và chuyển kho; POS nhiều chế độ; giao vận tích hợp nhiều hãng; bảng giá phức tạp, combo, bảo hành/bảo trì, nhân sự/chấm công, sổ quỹ đầy đủ, vay vốn, CRM, marketing, kênh bán đa sàn, kế toán tổng hợp. Những mục này hiện không phục vụ yêu cầu đã nêu và làm tăng chi phí triển khai, bảo trì.

## 4. Sơ đồ menu và trang

```text
Tổng quan
Hàng hóa
  Danh sách hàng hóa
  Thẻ kho (mở từ từng hàng)
Kho
  Nhập hàng
  Kiểm kho
  Xuất kho / điều chỉnh (P1 nếu ngoài đơn hàng)
Đơn hàng
  Danh sách đơn
  Đơn lỗi đồng bộ
  Chứng từ bán
Hóa đơn điện tử
  Chờ phát hành
  Đã phát hành
  Phát hành lỗi
Báo cáo
  Nhập – xuất – tồn
  Đơn hàng
  Hóa đơn
Thiết lập
  Người dùng và quyền
  Kết nối website nguồn
  Kết nối nhà cung cấp HĐĐT
  Mẫu in
```

Trang danh sách dùng cùng một khung: thanh tìm kiếm theo mã/tên, bộ lọc theo trạng thái/ngày/đối tác, bảng có sắp xếp và phân trang, chọn dòng để mở chi tiết, nút xuất dữ liệu. Tất cả bộ lọc phải phản ánh vào URL để mở lại và chia sẻ liên kết nội bộ.

## 5. Luồng nghiệp vụ và quy tắc

### 5.1 Hàng hóa và tồn kho

- **SKU** là khóa đối chiếu với website nguồn; không dùng tên hàng làm khóa vì tên có thể thay đổi.
- Số lượng lưu bằng kiểu số phù hợp đơn vị tính; nếu chỉ bán từng chiếc/hộp thì dùng số nguyên. Không cho tồn âm ở P0, trừ khi khách chủ động chọn quy tắc khác.
- `tồn khả dụng = tồn thực tế - số lượng đã giữ cho đơn chưa xuất`.
- Mọi tăng/giảm tồn tạo một dòng thẻ kho với loại biến động, mã chứng từ, SKU, số lượng trước/sau, thời điểm, người thực hiện. Không sửa hoặc xóa trực tiếp dòng thẻ kho đã hoàn thành; điều chỉnh bằng chứng từ đảo/điều chỉnh mới.
- Đổi giá hoặc tên hàng không làm thay đổi dòng chứng từ lịch sử vì chứng từ lưu snapshot tên, đơn vị, giá, thuế tại thời điểm lập.

### 5.2 Nhập hàng

1. Chọn nhà cung cấp; tìm/nhập SKU, số lượng, đơn giá và giảm giá.
2. **Lưu tạm**: chưa tăng tồn, cho phép sửa; hệ thống cấp mã phiếu.
3. **Hoàn thành**: xác thực có ít nhất một dòng, số lượng dương, SKU hợp lệ; trong cùng giao dịch cơ sở dữ liệu, khóa tồn cần thiết, cập nhật tồn và ghi thẻ kho. Sinh PDF phiếu nhập.
4. **Hủy phiếu đã hoàn thành**: không xóa lịch sử; tạo bút toán đảo nếu hàng chưa bị xuất hoặc yêu cầu quy trình điều chỉnh/duyệt khi tồn không đủ. Không cho hủy lặng lẽ dẫn đến tồn âm.
5. Số hóa đơn đầu vào chỉ là dữ liệu tham chiếu; tải/đọc hóa đơn đầu vào tự động là P1 và cần nguồn dữ liệu hợp lệ.

### 5.3 Kiểm kho

1. Tạo phiếu, chọn SKU, ghi tồn hệ thống tại thời điểm bắt đầu và số thực đếm.
2. Hiển thị chênh lệch từng dòng; cho phép lưu tạm và kiểm tiếp.
3. Khi **Hoàn thành/cân bằng**, kiểm tra lại tồn hiện tại. Nếu đã có biến động từ lúc bắt đầu, yêu cầu làm mới hoặc người có quyền xác nhận chênh lệch mới; tránh ghi đè giao dịch vừa phát sinh.
4. Tạo biến động điều chỉnh tương ứng, ghi người duyệt và lý do; in/tải PDF.

### 5.4 Đơn từ website nguồn và xuất hàng

Trạng thái đề xuất: `mới nhận → cần đối chiếu → đã xác nhận/giữ hàng → đang xử lý → đã xuất/giao → hoàn tất`; nhánh lỗi: `thiếu SKU`, `thiếu tồn`, `lỗi dữ liệu`, `đã hủy`, `hoàn một phần/toàn bộ`.

- Website nguồn gửi `source_system`, `external_order_id`, thời gian tạo/cập nhật, thông tin khách và giao nhận cần thiết, tiền tệ, dòng hàng (`external_sku`, số lượng, đơn giá, giảm giá, thuế), phí vận chuyển, tổng tiền, phương thức và trạng thái thanh toán.
- Khóa duy nhất `(source_system, external_order_id)` để nhận lại webhook mà không tạo đơn trùng. Mỗi lần cập nhật có `event_id` hoặc `version` để bỏ qua sự kiện cũ.
- Nhận đơn vào hàng đợi; trả lời nhanh cho nguồn, xử lý bất đồng bộ. Xác thực chữ ký webhook/API key, giới hạn tốc độ và ghi lỗi kỹ thuật không lộ thông tin nhạy cảm.
- Đối chiếu SKU; nếu không khớp thì vào hàng chờ xử lý thủ công, **không tự tạo hàng** hoặc trừ tồn.
- Chỉ giữ hàng khi đơn được xác nhận. Chỉ trừ tồn thực tế một lần khi xuất kho. Hủy trước xuất giải phóng tồn giữ; hủy sau xuất phải qua hoàn/nhập trả.
- Khi xuất thiếu hàng: không tự đánh dấu hoàn tất; cho phép giữ đơn, xuất một phần hoặc hủy phần thiếu theo quy tắc cần khách chốt.
- Không tự phát hành HĐĐT ngay khi nhận webhook; chỉ phát hành theo điểm nghiệp vụ được duyệt để tránh hóa đơn cho đơn bị hủy/chưa giao.

### 5.5 Chứng từ và hóa đơn điện tử

**Chứng từ PDF** là phiếu nội bộ/phiếu bán/phiếu nhập để in, lưu và đối soát; **không tự nó là hóa đơn điện tử VAT**. Mẫu cần logo của khách, mã chứng từ, ngày giờ, bên bán/bên mua, dòng hàng, đơn vị, số lượng, đơn giá, giảm giá, thuế/tổng, ghi chú và người lập. PDF tạo từ snapshot bất biến, có phiên bản mẫu và thời điểm tạo.

**Hóa đơn điện tử VAT:** tích hợp nhà cung cấp HĐĐT qua API được cấp phép, thay vì tự tạo file PDF rồi gọi đó là hóa đơn hợp pháp. Luồng đề xuất: chọn đơn/chứng từ đủ điều kiện → nhập/kiểm tra thông tin người mua và thuế → xem trước → gửi phát hành → nhận mã, số, ký hiệu, trạng thái, PDF/XML hoặc link tra cứu → lưu kết quả. Trạng thái riêng: `chưa phát hành`, `đang gửi`, `phát hành thành công`, `lỗi có thể thử lại`, `cần đối soát`. Retry phải tra cứu trạng thái theo khóa đối tác trước để tránh phát hành trùng. Điều chỉnh/thay thế/hủy hóa đơn đã phát hành là luồng riêng, chỉ thiết kế chi tiết sau khi chọn nhà cung cấp và xác nhận quy trình kế toán.

Tài liệu KiotViet mô tả phát hành tự động lúc thanh toán hoặc phát hành sau từ danh sách hóa đơn, và có trạng thái phát hành lỗi. Đây là **tham khảo nghiệp vụ**, không phải bằng chứng tài khoản khảo sát đã bật dịch vụ này. Xem [hướng dẫn KiotViet về HĐĐT](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-hoa-don-dien-tu/ket-noi-hoa-don-dien-tu-kiotviet-einvoice/).

## 6. Đặc tả màn hình chính

| Trang | Thành phần và hành vi bắt buộc | Trạng thái cần thiết |
|---|---|---|
| Tổng quan | Thẻ đơn mới/chờ xử lý/lỗi; SKU tồn thấp; nhập/xuất hôm nay; hoạt động gần đây; liên kết mở danh sách đã lọc. | Đang tải, rỗng, lỗi từng widget; không làm hỏng toàn trang. |
| Hàng hóa | Tìm SKU/tên/mã vạch; lọc nhóm và tồn; bảng SKU, tên, đơn vị, giá, tồn thực/giữ/khả dụng, ngưỡng; chi tiết có thẻ kho; tạo/sửa hàng. | SKU trùng, dữ liệu thiếu, không có kết quả, ảnh lỗi tải. |
| Nhập hàng | Danh sách phiếu và trạng thái; biểu mẫu tìm SKU, dòng hàng, nhà cung cấp, số chứng từ, ngày, ghi chú, tổng; lưu tạm/hoàn thành; xem/in PDF. | Hàng không tồn tại, số lượng/giá sai, xung đột tồn, lưu thất bại. |
| Kiểm kho | Bảng tồn hệ thống/thực tế/chênh lệch; lọc khớp/lệch/chưa kiểm; lưu tạm, xem trước, cân bằng có xác nhận. | Tồn thay đổi trong khi kiểm, dòng chưa đếm, sai quyền. |
| Đơn hàng | Danh sách theo mã ngoài/mã nội, trạng thái, nguồn, ngày, khách, tổng, lỗi đồng bộ; chi tiết có dòng hàng và timeline; xác nhận, giữ, xuất, hoàn/hủy theo quyền. | SKU không khớp, thiếu tồn, webhook trùng/cũ, lỗi nguồn, xử lý một phần. |
| Chứng từ | Danh sách và chi tiết; xem trước, in/tải PDF; tham chiếu đơn và biến động kho. | PDF đang tạo, lỗi tạo, mẫu thiếu trường. |
| HĐĐT | Hàng chờ phát hành, xem trước, phát hành, tra cứu trạng thái, tải tệp do nhà cung cấp trả, xử lý lỗi. | Timeout không rõ kết quả, lỗi từ nhà cung cấp, sai thông tin thuế, đã phát hành trùng. |
| Báo cáo | Nhập–xuất–tồn theo kỳ/SKU; đơn theo trạng thái/nguồn; hóa đơn theo trạng thái; tải CSV/XLSX. | Kỳ không có dữ liệu, giới hạn phạm vi xuất, số liệu chờ đồng bộ. |
| Thiết lập | Người dùng/vai trò, nhà cung cấp HĐĐT, khóa tích hợp, mẫu in; hiển thị trạng thái kết nối và lần đồng bộ cuối. | Khóa sai/hết hạn, thiếu quyền, kiểm tra kết nối thất bại. |

**Giao diện responsive:** ưu tiên desktop 1366×768 và 1920×1080 vì bảng kho nhiều cột; tablet 768px dùng bộ lọc dạng panel; mobile 390px dùng danh sách dạng thẻ và thao tác chính ở vị trí dễ chạm. Đây là yêu cầu thiết kế mới, **chưa kiểm chứng** trên KiotViet trong phiên khảo sát. Mọi điều khiển phải có tên đọc được bởi screen reader, tab/focus rõ và hỗ trợ bàn phím; không chỉ dùng biểu tượng không nhãn.

## 7. Mô hình dữ liệu và backend đề xuất

Các bảng/đối tượng lõi:

| Đối tượng | Trường chính | Ràng buộc |
|---|---|---|
| `users`, `roles`, `permissions` | id, tên, trạng thái, vai trò | Quyền kiểm tra ở API, không chỉ ẩn nút UI. |
| `products` | id, SKU, barcode, tên, nhóm, đơn vị, giá, ngưỡng, trạng thái | SKU duy nhất; barcode nếu có nên duy nhất trong kho. |
| `suppliers` | id, mã, tên, liên hệ | Không xóa cứng nếu đã có phiếu. |
| `stock_balances` | product_id, on_hand, reserved, version | Một dòng/SKU cho một kho; cập nhật đồng thời có khóa/version. |
| `stock_movements` | id, product_id, loại, delta, before/after, document_id, actor, time | Bất biến; chỉ ghi qua giao dịch nghiệp vụ. |
| `purchase_receipts` + `lines` | mã, NCC, trạng thái, thời gian, tiền, SKU, số lượng, giá | Hoàn thành một lần; hủy bằng nghiệp vụ đảo. |
| `stock_counts` + `lines` | mã, trạng thái, snapshot tồn, thực đếm, chênh lệch, người duyệt | Kiểm tra xung đột khi cân bằng. |
| `orders` + `lines` | nguồn, mã ngoài, mã nội, trạng thái, thông tin giao hàng, tiền, snapshot dòng | Unique nguồn+mã ngoài; phiên bản sự kiện. |
| `integration_events` | event_id, nguồn, digest, trạng thái, lỗi, lần thử | Idempotency, retry, truy vết; giới hạn lưu payload nhạy cảm. |
| `documents` | loại, mã, order_id, snapshot JSON, PDF path/hash, version | Bất biến sau hoàn thành. |
| `e_invoices` | document_id, provider, request_key, trạng thái, mã/số/ký hiệu, tệp, lỗi | Một hóa đơn gốc hợp lệ cho một chứng từ theo quy tắc nhà cung cấp. |
| `audit_logs` | actor, action, entity, before/after đã lọc, time | Không ghi mật khẩu, token, thông tin thanh toán đầy đủ. |

API tối thiểu (tên tham khảo):

```text
GET/POST/PATCH   /api/products
GET              /api/products/{id}/stock-ledger
GET/POST         /api/purchase-receipts
POST             /api/purchase-receipts/{id}/complete
GET/POST         /api/stock-counts
POST             /api/stock-counts/{id}/reconcile
GET              /api/orders
GET              /api/orders/{id}
POST             /api/orders/{id}/confirm
POST             /api/orders/{id}/dispatch
POST             /api/integrations/{source}/orders/webhook
GET              /api/integration-events
GET              /api/documents/{id}/pdf
POST             /api/e-invoices/{id}/issue
POST             /api/e-invoices/{id}/reconcile
GET              /api/reports/stock
```

Yêu cầu backend: giao dịch DB cho hoàn thành phiếu và cập nhật tồn; khóa hoặc optimistic concurrency; khóa idempotency cho webhook, xuất kho và phát hành HĐĐT; hàng đợi retry có backoff và dead-letter; kiểm tra đầu vào/authorization ở server; phân trang tại DB; chỉ mục cho SKU, `(source_system, external_order_id)`, trạng thái+thời gian, product_id+time của thẻ kho; sao lưu và khôi phục đã thử. Không đưa token tích hợp vào trình duyệt.

## 8. Tích hợp website nguồn trong tương lai

Vì website nguồn chưa triển khai, chưa thể cố định endpoint hoặc mapping cuối cùng. Nên chốt sớm hợp đồng OpenAPI/webhook gồm: schema có version; chữ ký HMAC hoặc OAuth máy–máy; `event_id`, `external_order_id`, `updated_at`; mã SKU chuẩn; trạng thái đơn và thanh toán; quy tắc retry; múi giờ; tiền tệ; mã lỗi; cách đối soát khi mất webhook. Website nguồn là nơi tạo đơn; website kho là nơi ghi nhận xử lý và xuất hàng. Cần quyết định hệ thống nào là **nguồn sự thật** cho trạng thái đơn sau khi xuất và cho số tồn hiển thị bên website bán.

Đề xuất đồng bộ hai chiều tối thiểu: nguồn → kho gửi đơn/cập nhật/hủy trước xuất; kho → nguồn trả ACK, trạng thái xác nhận/thiếu hàng/đã xuất/hủy, và tồn khả dụng nếu website bán cần hiển thị tồn. Có job đối soát định kỳ theo `updated_at` để bù webhook thất lạc. Giao diện quản trị cần hàng chờ lỗi với nguyên nhân cụ thể và nút thử lại có kiểm soát.

## 9. Quyền, bảo mật và vận hành

- Vai trò đề xuất: **Quản trị** (cấu hình và quyền), **Kho** (nhập/kiểm/xuất), **Bán hàng** (xem/xử lý đơn), **Kế toán** (chứng từ/HĐĐT/báo cáo). Một người có thể mang nhiều vai trò.
- Quyền nhạy cảm tách riêng: sửa giá vốn, cân bằng kho, hủy phiếu hoàn thành, phát hành/điều chỉnh HĐĐT, xuất dữ liệu, quản lý khóa tích hợp.
- Đăng nhập dùng mật khẩu băm mạnh, HTTPS, session an toàn, giới hạn thử đăng nhập; cân nhắc MFA cho quản trị/kế toán. Ghi nhật ký thay đổi nghiệp vụ, không ghi bí mật hoặc dữ liệu cá nhân thừa.
- Giám sát: số webhook lỗi/chờ quá hạn, độ lệch đối soát, tồn âm (mục tiêu bằng 0), phiếu hoàn thành lỗi, phát hành HĐĐT không rõ trạng thái; cảnh báo cho người vận hành.
- Migrations có kế hoạch backup/rollback; triển khai backend tương thích schema cũ trước khi bật tính năng mới; không xoá cột/bảng dữ liệu trong cùng đợt phát hành gây mất dữ liệu.
- Không cho công cụ tìm kiếm lập chỉ mục trang nội bộ; cấu hình `noindex`, kiểm soát cache và tải file chứng từ có kiểm tra quyền.

## 10. Kiểm thử chấp nhận bắt buộc

1. Tạo SKU hợp lệ; SKU trùng bị chặn; sửa tên không làm đổi chứng từ cũ.
2. Nhập 10 đơn vị, hoàn thành một lần: tồn tăng đúng 10, một biến động kho; gọi lại API không tăng lần hai.
3. Hai người cùng xuất số lượng vượt tồn: chỉ giao dịch đủ điều kiện thành công, không có tồn âm.
4. Kiểm kho khi có nhập/xuất đồng thời: hệ thống phát hiện snapshot cũ và yêu cầu xử lý xung đột.
5. Webhook đơn lặp hoặc đến sai thứ tự: một đơn nội bộ, giữ version mới nhất, không xuất hai lần.
6. SKU ngoài không khớp: đơn vào hàng lỗi; tồn và chứng từ không đổi.
7. Hủy trước xuất giải phóng tồn giữ; hủy sau xuất không tăng tồn nếu chưa có phiếu hoàn/nhập trả hợp lệ.
8. PDF phiếu nhập/bán đúng số, tổng, ngày và snapshot; người không có quyền không tải được.
9. API HĐĐT timeout sau khi gửi: tra cứu trước retry, không phát hành trùng; lỗi hiển thị có thể xử lý.
10. Dashboard và báo cáo khớp thẻ kho trong các kỳ kiểm thử; phân trang/lọc hoạt động trên dữ liệu lớn.
11. Keyboard, focus, nhãn đọc màn hình; desktop/tablet/mobile ở kích thước mục 6; trạng thái tải/rỗng/lỗi không làm mất dữ liệu nháp.

## 11. Đề xuất thứ tự triển khai

1. Chốt nghiệp vụ và mẫu chứng từ; dữ liệu SKU; chọn nhà cung cấp HĐĐT.
2. Làm danh mục hàng, thẻ kho, nhập hàng, kiểm kho và phân quyền; kiểm thử đối soát tồn.
3. Làm đơn hàng thủ công/mô phỏng payload, xuất kho, chứng từ PDF.
4. Xây hợp đồng tích hợp với website nguồn và môi trường thử; thử webhook trùng, sai thứ tự, mất kết nối.
5. Tích hợp HĐĐT trên môi trường thử của nhà cung cấp; kiểm tra phát hành, lỗi, điều chỉnh theo quy trình được chốt.
6. Báo cáo, giám sát, thử nghiệm người dùng thực tế và triển khai có backup/rollback.

## 12. Quyết định còn cần khách xác nhận

| Vấn đề | Vì sao cần chốt |
|---|---|
| Website nguồn, cơ chế API/webhook và quyền sở hữu trạng thái đơn/tồn | Quyết định thiết kế tích hợp và đối soát. Hiện website chưa có. |
| Thời điểm giữ/trừ tồn: lúc xác nhận, đóng gói, giao hay thanh toán | Ảnh hưởng chống bán vượt tồn và hoàn/hủy. |
| Có xuất một phần, đổi/trả hàng, COD và nhiều phương thức thanh toán không | Ảnh hưởng trạng thái đơn và chứng từ. |
| Nhà cung cấp HĐĐT, phương pháp thuế, mẫu, chữ ký, quy trình xử lý sai sót | Cần cho tích hợp hợp lệ; giao diện KiotViet không cho biết cấu hình kế toán của khách. |
| Hàng có lô/hạn sử dụng, nhiều đơn vị quy đổi hay serial không | Quyết định mô hình tồn kho. |
| Mẫu PDF và thông tin pháp nhân/người mua bắt buộc | Cần để thiết kế mẫu in và HĐĐT. |
| Số người dùng, vai trò, kỳ vọng tải và nhập dữ liệu ban đầu | Cần để ước lượng và kiểm thử hiệu năng. |

## 13. Giới hạn của lần khảo sát

- Không xem được mã nguồn server, database, job đồng bộ hay thuật toán nội bộ của KiotViet. Giao diện và tài liệu công khai không chứng minh cách backend của họ được xây dựng.
- Không phát sinh phiếu, thanh toán, hủy hoặc phát hành HĐĐT trong tài khoản thật; các kết quả ghi dữ liệu và xử lý lỗi thực tế **chưa kiểm chứng**.
- Không đo chính xác pixel/font/breakpoint hoặc test mobile của KiotViet; phần responsive ở mục 6 là yêu cầu đề xuất cho website mới.
- Đã dùng REA ở lượt khảo sát bổ sung để điều hướng các màn hình chính và quan sát metadata request. Không thu nội dung request/response, token đăng nhập hay mã nguồn server. REA không thể cung cấp mã nguồn backend độc quyền; chỉ chứng minh những request mà trình duyệt đã phát trong cửa sổ quan sát.
- Tài liệu KiotViet được dùng đối chiếu: [nhập hàng](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-giao-dich/nhap-hang/), [kiểm kho](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-hang-hoa/kiem-kho/), [đặt hàng](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-dat-hang/dat-hang/), [HĐĐT](https://www.kiotviet.vn/huong-dan-su-dung-kiotviet/retail-hoa-don-dien-tu/ket-noi-hoa-don-dien-tu-kiotviet-einvoice/).

## 14. Kết luận phạm vi

Bản đầu nên là **hệ thống kho và xử lý đơn một kho**, gồm 7 nhóm menu chính: Tổng quan, Hàng hóa, Kho, Đơn hàng, Chứng từ, Hóa đơn điện tử, Báo cáo; Thiết lập dành cho quản trị. Trọng tâm không phải tái tạo mọi màn hình KiotViet mà là bảo đảm đơn từ website ngoài đi vào an toàn, tồn kho luôn đúng, chứng từ truy vết được và hóa đơn điện tử được phát hành qua đối tác phù hợp.

## 15. Khảo sát REA bổ sung ngày 21/11/2026

REA kết nối với phiên Chrome đã đăng nhập và chạy các kịch bản điều hướng có giới hạn. Không bấm lưu, hoàn thành, hủy, thanh toán hoặc phát hành hóa đơn. Evidence ID dưới đây nhận diện bản ghi quan sát trong phiên REA hiện tại; không phải tài liệu API công khai và có thể không truy cập được sau khi khởi động lại máy chủ REA.

| Luồng | Quan sát giao diện | Request đã thấy trong cửa sổ quan sát | REA Evidence ID |
|---|---|---|---|
| Hàng hóa | Danh sách có SKU, giá bán, giá vốn, tồn kho, khách đặt; lọc theo nhóm, tồn, nhà cung cấp, vị trí và trạng thái; nhập/xuất file. | `POST /api/branchs/{branchId}/masterproducts`, `GET /api/categories`, `GET /api/shelves` | `ev_3fff37fb4f03507cca548e13073bab0a388f5dacfcb1eb2f0f319708bdbfbd8a` |
| Nhập hàng | Danh sách có trạng thái phiếu tạm/đã nhập/đã hủy, bộ lọc ngày, người tạo, số hóa đơn đầu vào. Biểu mẫu mới có nhà cung cấp, dòng hàng, mã phiếu, lưu tạm/hoàn thành. Phiếu đã có mở chi tiết ngay dưới dòng, có tab thanh toán và thao tác in/xuất. | `POST /api/purchaseOrders/list` | `ev_976c3aeb7698340cc59b8b2ca25f750458b928575131274ac48a1d7e40f21d8c`, `ev_fff1b22f05d683f97d273c9c6fa5bbda83399911b1f13522cb0d2eea22f2061e`, `ev_042d8a5cce3032a6605f373cdb0911a044b19f3110d7f55ed8f77fe42a6deb7c` |
| Kiểm kho | Danh sách lọc phiếu tạm/đã cân bằng/đã hủy, có nút lập phiếu; cửa sổ quan sát không có phiếu phù hợp trong tháng. | Có request tới API quản lý KiotViet; chưa xác định hợp đồng ghi dữ liệu. | `ev_16d4cf14b3d3a726b066f8f855fa48c3e106993dbd19f7f8fd3cfc13395b8736` |
| Đặt hàng | Danh sách lọc trạng thái, giao hàng, thanh toán và kênh bán; không có đơn phù hợp trong tháng tại bộ lọc hiện tại. Nút tạo đơn mở ứng dụng bán hàng riêng. | `GET /api/orders` | `ev_52036316ef8ada5fba6a90fbe852334fe35cdb9ba49d9838b1e4c32ae0dc904b` |
| Hóa đơn bán | Danh sách lọc theo trạng thái hóa đơn, trả hàng, giao hàng; chi tiết hóa đơn mở dưới dòng và có in/xuất file. | `POST /api/invoices/list`, `POST /api/invoices/summary`, `GET /api/e-invoice/settingAllBranch`, `GET /api/e-invoice/templateStatusAllBranch` | `ev_0013e1b16fa26df7c873873f065747db10a0a5f0e7ae263b8998410b3f33d354`, `ev_de995d8965a9da345ab951855c01ecf1d18778044c3419672020756c9562dbce` |

**Giới hạn bằng chứng:** các endpoint trên là request thực tế từ frontend trong một lần mở trang, không chứng minh cấu trúc database, nghiệp vụ nội bộ hoặc API tích hợp được hỗ trợ cho bên thứ ba. REA chưa ghi nhận payload/response body và chưa thử tạo, sửa, hủy hay phát hành chứng từ. Menu hóa đơn điện tử có mặt; quy trình phát hành thực tế trên tài khoản này vẫn **chưa kiểm chứng**. Vì vậy đặc tả ở mục 5, 7 và 8 là thiết kế đề xuất cho hệ thống mới, không phải bản sao xác nhận của backend KiotViet.

## 16. Quét bổ sung các mục còn lại bằng REA

REA tiếp tục điều hướng qua các menu và biểu mẫu đọc được trong phiên Chrome đã đăng nhập. Các nút tạo mới chỉ được dùng để **mở biểu mẫu trống**; không nhập dữ liệu và không hoàn thành giao dịch. Các chức năng ngoài phạm vi quản lý một kho chỉ được kiểm kê ở mức menu hoặc trang danh sách. Phân loại dưới đây là **đề xuất phạm vi cho website mới**, không phải đánh giá chất lượng KiotViet.

| Mục KiotViet | Điều đã xác nhận | Đề xuất |
|---|---|---|
| Nhà cung cấp | Danh sách tìm theo mã/tên/điện thoại, có trạng thái, tổng mua và công nợ. | **P0:** hồ sơ nhà cung cấp gọn để gắn với phiếu nhập; công nợ chi tiết P1 nếu khách cần. |
| Trả hàng nhập | Có phiếu tạm/đã trả/đã hủy. Biểu mẫu gồm nhà cung cấp, SKU, số lượng, giá nhập, giá trả lại và tiền nhà cung cấp trả. | **P1:** cần luồng hoàn tồn và giá vốn đúng nếu thực tế có trả hàng cho nhà cung cấp. Trước khi triển khai P1, P0 phải có quy tắc xử lý trường hợp này bằng điều chỉnh kho có kiểm soát. |
| Hóa đơn đầu vào | Trang báo **chưa có kết nối với Cơ quan Thuế**. | **P1:** nhận/đối soát hóa đơn đầu vào tự động; **P0** vẫn lưu số hóa đơn đầu vào trên phiếu nhập và cho đính kèm chứng từ nếu khách có file. |
| Trả hàng bán | Có trả theo hóa đơn, trả nhanh, chuyển hoàn và hoàn tiền; lọc trạng thái xử lý/giao hàng. | **P1:** xây luồng trả/hoàn gắn đơn gốc, nhập lại tồn khi phù hợp. Nếu website nguồn có trả hàng ngay từ đầu, đưa luồng này lên P0. |
| Xuất hủy, xuất dùng nội bộ | Hai loại phiếu riêng, đều có phiếu tạm/hoàn thành/hủy, người thực hiện và giá trị. | **P1:** chỉ cần khi khách xác nhận phát sinh; có thể dùng một mô hình biến động kho với mã lý do riêng. |
| Kiểm kho | Biểu mẫu trống phân loại hàng khớp/lệch/chưa kiểm, cho nhập tồn thực tế và tính số lượng, giá trị lệch. | **P0:** giữ nguyên nhu cầu kiểm kho và bước duyệt/cân bằng tồn. |
| Khách hàng | Danh sách có nhóm, loại cá nhân/công ty, trạng thái và thông tin giao dịch. | **P0:** lưu thông tin người mua cần cho đơn và hóa đơn; không làm CRM, sinh nhật hoặc chăm sóc khách hàng. |
| Sổ quỹ, mua dịch vụ | Sổ quỹ có phiếu thu/chi, nhiều loại quỹ, công nợ; mua dịch vụ theo dõi chi phí và đối tác. | **Ngoài P0:** nếu chỉ cần đơn từ website khác và kho, lưu trạng thái thanh toán trong đơn/chứng từ; cân nhắc công nợ sau. |
| Báo cáo | Có báo cáo đặt hàng, bán hàng, hàng hóa, nhà cung cấp và nhiều loại khác. | **P0:** nhập–xuất–tồn, đơn, hóa đơn; **P1:** hiệu quả theo nhà cung cấp, biểu đồ bán hàng chi tiết. |
| Nhân viên, chấm công, lương, hoa hồng; marketing/Zalo; bảo hành; vay vốn | Đã thấy trong menu nhưng không thuộc nghiệp vụ một kho và đơn từ website ngoài. | **Bỏ khỏi phạm vi hiện tại.** Chỉ giữ người dùng, vai trò và nhật ký thao tác. |

### Thiết lập quan trọng đã kiểm tra

- Tài khoản tham chiếu đang chọn **giá vốn trung bình**; tùy chọn giá vốn cố định tồn tại. Quản lý **lô/hạn sử dụng đang tắt**. Vì vậy tên sản phẩm có ghi hạn dùng không đủ để kết luận khách cần tồn theo lô. Cần chốt phương pháp giá vốn trước khi xây thẻ kho.
- Thiết lập đơn hàng đang **không cho đặt khi hết tồn** và **không cho giao dịch khi hết tồn**. Website mới nên mặc định không cho xuất âm; cần quy tắc giữ tồn cho đơn nhập từ website nguồn.
- Tùy chọn **chặn sửa/hủy hóa đơn đã phát hành HĐĐT** đang bật. Website mới cần lưu chứng từ đã phát hành dưới dạng bất biến và xử lý sai sót bằng quy trình điều chỉnh/thay thế phù hợp với nhà cung cấp HĐĐT.
- Thiết lập **hóa đơn điện tử đang tắt** trên tài khoản khảo sát. Trang kết nối API hiển thị chưa có kết nối hoạt động và thông báo bên thứ ba không được phép truy xuất khách hàng, hóa đơn, đơn đặt hàng. Đây là trạng thái tài khoản tham chiếu, **không phải** kết luận về khả năng tích hợp của website mới hoặc API KiotViet nói chung.
- Mẫu in có loại hóa đơn, trả hàng, nhập hàng, trả hàng nhập, xuất hủy và phiếu thu/chi. Website mới chỉ cần mẫu PDF cho chứng từ được đưa vào phạm vi P0/P1.

### Tab và phạm vi quan sát

- REA liệt kê các tab CDP trước và sau khi mở **Bán hàng**. Trong lần thử, nút này chuyển chính tab quản lý sang `/sale/#/`, nơi có Bán nhanh, Bán thường, Bán giao hàng, tìm hàng và thanh toán; không phát sinh tab KiotViet mới. Điều này chỉ chứng minh hành vi của lần thử đó, không khẳng định mọi chức năng đều cùng tab.
- Mục **Đặt hàng** dẫn tới `/sale/#/?cart=Order`, tức luồng tạo đơn nằm ở ứng dụng bán hàng riêng. Chưa đi sâu vì website mới nhận đơn từ nguồn khác và không cần POS đầy đủ ở P0.
- Nếu một mục khác mở tab mới, cần chọn tab đó qua `list_browser_targets` trước khi kết luận không có giao diện. Trong lượt này không mở sâu các đích ngoài phạm vi như marketing, chấm công, vay vốn, vận chuyển nhiều đối tác.

**Bằng chứng REA chọn lọc:** nhà cung cấp `ev_5a4f1a1db21fc2b315bcce98e91ddebbbfc00af893b214627d5c5298c17d06f8`; trả hàng nhập `ev_24479d1a1202e32327ad941216ab4828aaf04cbd755b9ec37e8ef0a1e97d1660`, biểu mẫu `ev_f732863b2d640b854443daca4ab918fbc299f3e06d301fd7ea72b988e7244035`; hóa đơn đầu vào `ev_f4a9252bdf2dcc5fa61a9331666df900363b756721502c2927a86420df1dfe49`; trả hàng bán `ev_88da06beb079c06f81c94e5c8fb8f72c53c58e557e3a33e294a40b70e06f6035`; kiểm kho mới `ev_5ba77a7fcf91ff599fdf09664c3ae7777b5dd2cb5f999e363c76852e29ca2136`; thiết lập hàng hóa `ev_5ad285acf4989adae38c84488affcb62330438b8da4dd84fad5260dfc1bd45b7`, đơn hàng `ev_08d093173f296478890f824ea0cde04d9ce50f95c07f1146b5137be0b981fbdc`, HĐĐT `ev_82997db5aa53b122e52ac139726f699c800bf3974f861830bcc174e620d90d89`, API `ev_bc7b1fda8187d4daec67a134ebe9e25ccf1d1acddccde8aec73d2ed28373a5b8`, mẫu in `ev_a6146b3acd79f4850d1bc550e9deca2521abf115c6ca3c592925b943655d61d5`; chuyển sang ứng dụng bán hàng `ev_6cfa9fb7fdbe07be1e6b203198bf5f714e4b54b2f40054c91077a2a1952eb2e6`.

## 17. Kiểm tra lại luồng chính bằng REA

REA kiểm tra lại 11 màn hình trong phiên Chrome đã đăng nhập. Các dấu hiệu giao diện dưới đây khớp với lần khảo sát trước. Phạm vi quan sát gồm điều hướng, đọc nội dung màn hình và metadata mạng khi mở trang.

| Màn hình | Kết quả kiểm tra lại | Evidence ID |
|---|---|---|
| Kiểm kho | Biểu mẫu có tồn hệ thống, tồn thực tế, số lượng lệch và nhóm chưa kiểm. | `ev_8f9b9210c8a028d1c34373251b17d34ff2d6caffcdc2689e68fdb57e4c49e355` |
| Hàng hóa | Danh sách hiển thị giá vốn và số lượng khách đặt. | `ev_4a824fba0429539b78581618daa1b07ba8ef5c81337db55113172eb713318e49` |
| Danh sách phiếu nhập | Tìm theo mã phiếu và số hóa đơn đầu vào, có trạng thái đã nhập. | `ev_29c20b6db692efcabfef6ac7158e5eaaed3e51655058c8868a559e27046bc84a` |
| Lập phiếu nhập | Tìm hàng và nhà cung cấp, có Lưu tạm và Hoàn thành. | `ev_243391bcce50a8cbf5eea7a8838a97ae4568b74162377ea2435476c0c8579dd8` |
| Đặt hàng | Danh sách có bộ lọc trạng thái. Bộ lọc hiện tại không trả về đơn phù hợp. | `ev_0c66b4e15c1d1383cf6473864ce8d0d5beb72e9887a3220675e1742f9b27e496` |
| Hóa đơn bán | Danh sách có trạng thái và số tiền khách đã trả. | `ev_2318d58c126c2bcdb4a6da06911c47ef57b311ec2d2916cc1461a35a4aa7434f` |
| Hóa đơn đầu vào | Màn hình vẫn báo chưa kết nối với Cơ quan Thuế. | `ev_d76f480e39b384fe2e3f8fc7ecf09eea4031a6a4e58d52f823cb0e13dd74b5c4` |
| Hóa đơn điện tử | Có mục thiết lập phát hành. Công tắc hóa đơn điện tử vẫn tắt. | `ev_133d4bceef62a112b567efb4d1e8243e7053c9bd541d731a7933e374a883ee8f` |
| Báo cáo hàng hóa | Có bộ chọn nội dung báo cáo. | `ev_98960c01d3764cc69a95b0d0b60d2d564c75213c355a915d92bb91d567dfc637` |
| Tổng quan | Có kết quả bán hàng hôm nay và hoạt động gần đây. | `ev_c1d97e89461f614e63193cb28cc70ae018d4a3ecc66e87307f4a904d03dc986c` |
| Bán hàng | REA kiểm kê lại tab sau khi mở. Ứng dụng bán hàng dùng cùng tab và có các chế độ Bán nhanh, Bán thường và Bán giao hàng. | `ev_0cb0e1809b7c3c431f3c257033246388c6d64b85e0baa79b1752620e61c0eef4` |

**Chưa kiểm chứng:** chi tiết đơn chưa có bản ghi phù hợp, kết quả ghi dữ liệu khi hoàn thành giao dịch, phát hành hóa đơn điện tử và xử lý phía máy chủ. Không thay đổi phạm vi đề xuất từ lần khảo sát này.

## 18. Kiểm thử giao dịch trên tài khoản dùng thử

Dữ liệu thử dùng nhãn REA-TEST-20261121. Tại thời điểm đối chiếu, tài khoản đã ghi nhận một SKU thử, một phiếu nhập tạm và một phiếu nhập hoàn thành.

| Kịch bản | Kết quả quan sát | Evidence ID |
|---|---|---|
| Tìm và thêm hàng vào phiếu nhập | Tìm theo mã, chọn SKU và xác nhận giá cùng số lượng trên dòng trước khi lưu. | `ev_7e5dd71cff4ec709a10cffb54c42f779066332c8ad59c2b232841b6af096a99f` |
| Lưu tạm và mở lại phiếu nhập | KiotViet xác nhận lưu PN000047. Mở lại thấy trạng thái **Phiếu tạm** và ghi chú thử. Request lưu do trình duyệt gửi trả HTTP 200. | `ev_2e9d471eae5c5ac1f163e56bdddfe005dd617a3d1e723a6fdb7359d3b574cfaf`, `ev_2ace34612c40bee49aafd46f9a3c694d46c728175a35ff1e04cbf1b52bbf4e99` |
| Tạo SKU thử | Tạo thành công REATEST211126. Mở lại thấy giá vốn, giá bán và tồn đều bằng 0. | `ev_7bc76365e737c8f37ca693cb45aeaf5684a98d84801fda9d3e037fc15d3b9a69` |
| Hoàn thành nhập kho | Phiếu PNREATEST211126 nhập 1 đơn vị với tổng tiền 0 ₫. KiotViet yêu cầu xác nhận do thiếu nhà cung cấp. Sau khi người dùng đồng ý, ứng dụng báo lưu thành công và danh mục hiển thị tồn từ **0 lên 1**. | `ev_21e06c9bb259a7b7377b387e05851de638f498bce62311c3c84becc184680158`, `ev_a7b799b5b8e7cb0afa7acb65dc8a051d178bd955bdd234b6a9e17d13ad5b6827` |
| Tìm SKU trong kiểm kho | Gợi ý hiển thị đúng mã và tồn 1. Sau khi chọn gợi ý, bảng đếm vẫn có 0 dòng trong lần thử. Chưa kiểm chứng cân bằng tồn và chưa lưu biểu mẫu KKREATEST211126. | `ev_9211402c7f5649cc10dc664a297982c9db114cff176dd7bdf6a7def1e57407a4`, `ev_06227fcf24aba331e5811fe7bfb632f616ebd3e40dd8d0fcf83e304d390c5590` |

Dữ liệu thử đã lưu gồm SKU REATEST211126, phiếu tạm PN000047 và phiếu hoàn thành PNREATEST211126. Phiếu tạm dùng một SKU có sẵn và chưa được hoàn thành.

**Chưa kiểm chứng trong lần này:** tạo đơn, hoàn thành hóa đơn bán, trừ tồn khi bán, tải PDF và phát hành hóa đơn điện tử. Lớp duyệt tự động chặn thao tác mở Bán hàng trên tab đang có biểu mẫu kiểm kho thử chưa lưu. Thiết lập phát hành HĐĐT trên tài khoản tham chiếu đã được quan sát ở mục 17.
