# Chặng 105 · Vận đơn & Quản lý giao hàng

Khảo sát 20/12/2026 trên `main` tại `445dc2b`, [CI xanh](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50629070894). PR #24–26 đã có trên main. Chặng này chỉ chốt thiết kế và checklist; chưa triển khai API, migration, hay thử nghiệp vụ. Hai bản sửa tài liệu đang mở ở checkout chính được giữ nguyên.

## Nguồn, quyết định và khoảng trống

- [SHIP-001](../../../docs-spec/02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [DEL-001](../../../docs-spec/02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md), [DEL-002](../../../docs-spec/02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md), [SETTINGS-DELIVERY-001](../../../docs-spec/02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); [AC Vận đơn](../../../docs-spec/06-testing/don-hang/van-don/shipment-ac-tc.md) và [AC Giao hàng](../../../docs-spec/06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md).
- Schedule Store.xlsx (Chi tiết): DB-09/97 và API-04/105 đang làm; BE-16/113, BE-37/123, FE-14/124, FE-34/130 chưa bắt đầu. Không đổi trạng thái.
- [ADR 0013](../../adr/0013-payment-and-cod.md) thắng các dòng Pending cũ về COD/PC; [ADR 0014](../../adr/0014-cancel-reversal-matrix.md) quyết định hủy; [ADR 0015](../../adr/0015-settings-pending-disposition.md) quyết định chênh lệch chuyển hoàn. [ADR 0016](../../adr/0016-store-origin-integration-business.md) chi phối luồng Origin nếu kết nối sau; không tự kết nối hoặc giả lập đồng bộ.
- Chưa có bảng/API vận đơn, màn nghiệp vụ hay thiết lập Giao hàng ghi thật. Kho **đã** có `PICKUP` và `DELIVERY_RETURN`, kiểm lượng và tham chiếu movement nguồn; luồng giao hàng chưa gọi các lệnh này.
- Hóa đơn hiện tại là POS tại quầy: đọc từ `sales_pos_invoices` và API mặc định Hoàn thành; checkout POS xuất ngay. **Không dùng checkout POS để lập hóa đơn giao hàng và không đưa hóa đơn Chờ xử lý vào projection mặc định Hoàn thành.** Chặng 106 chốt mô hình hóa đơn có phân loại và trạng thái riêng trước khi mở ghi; giữ nguyên dữ liệu/logic POS cũ. Sổ quỹ đã có quỹ, phiếu và cấn cọc trên đường thử tại quầy; chưa có handler phân bổ COD/batch theo vận đơn hoặc dòng điều chỉnh nợ giao hàng. Không dùng phiếu lập tay để bắt chước bút toán COD liên kết.

## Vòng đời duy nhất, từ vận đơn

| Từ | Đến hợp lệ theo luồng chính | Tác động |
| --- | --- | --- |
| Chờ xử lý | Đang lấy hàng | Không ghi kho/tiền |
| Đang lấy hàng | Đã lấy hàng hoặc Chờ lấy lại | Chỉ Đã lấy hàng sinh `PICKUP`, khóa tồn, kiểm SKU/đơn vị và giá vốn |
| Chờ lấy lại | Đang lấy hàng | Không ghi kho/tiền |
| Đã lấy hàng | Đang giao hàng | Không xuất lại |
| Đang giao hàng | Giao thành công, Chờ giao lại hoặc Chờ chuyển hoàn | Nhánh thất bại bắt buộc lý do, lưu sự kiện; không tạo trạng thái thứ 13 |
| Chờ giao lại | Đang giao hàng | Không xuất lại |
| Chờ chuyển hoàn | Đang chuyển hoàn | Không nhập; hàng còn trên đường |
| Đang chuyển hoàn | Đã chuyển hoàn hoặc Chờ chuyển hoàn lại | Đã chuyển hoàn bắt buộc kê số hàng nhận về còn bán được |
| Chờ chuyển hoàn lại | Đang chuyển hoàn | Không ghi kho/tiền |
| Giao thành công / Đã chuyển hoàn / Đã hủy | Kết thúc, không quay ngược bằng nút trạng thái | Hóa đơn lần lượt Hoàn thành / Không giao được / Đã hủy; độc lập thanh toán |

Hủy là **lệnh trên hóa đơn**, không phải nút hủy vận đơn riêng. Chỉ Admin trước xuất, có lý do, hủy kèm vận đơn, đảo công nợ/COD, lập PC cho mọi tiền đã thu trực tiếp; cọc đã phân bổ trở về Phiếu đặt thay vì tự hoàn, mở lại phần chưa xử lý. Khi chưa có đủ các thao tác đảo/cấn, chặn trường hợp đó, không hủy nửa chừng. Sau xuất chỉ xử lý qua chuyển hoàn khi chưa giao thành công, hoặc Trả hàng bán theo nghiệp vụ nguồn được phép; không đổi trạng thái kết thúc tùy ý.

## Checklist triển khai và kiểm chứng

| Chặng | Phạm vi và tiêu chí đạt |
| --- | --- |
| 106 · DB-09, API-04, BE-16, FE-14 | Migration cộng thêm, hóa đơn giao hàng có trạng thái bán/tài chính riêng; mỗi hóa đơn giao đi tối đa một vận đơn qua FK + unique, snapshot SKU/hệ số, người nhận và địa chỉ; không backfill từ khách/đơn cũ. Nhật ký event append-only. API đọc dự kiến `GET /api/v1/shipments`, `GET /api/v1/shipments/{id}`: tìm mã và lọc kỳ/trạng thái, mới tạo trước + ID tie-break, 20 mặc định (10/20/50/100), trả lỗi/rỗng đúng, không lộ liên hệ/tài chính. Cột, in, Excel và quyền Staff chưa tự coi đã đạt. |
| 107 · BE-37, FE-34 | Thiết lập Admin duy nhất: mặc định Bán giao hàng **tắt**, không tắt phân hệ giao hàng hay kiểm thực nhận chuyển hoàn; thay đổi chỉ áp dụng giao dịch mới, không ghi đè lựa chọn chủ động, nháp hoặc chứng từ cũ. API có version + audit. Tạo hóa đơn giao hàng và vận đơn Chờ xử lý cùng transaction; cấm từ nháp/bán tại quầy/Phiếu đặt chưa chuyển. Có phí giao riêng, có khách xác định nếu còn nợ/COD, không xuất hoặc giữ tồn; nếu đường Booking/Origin chưa sẵn sàng, giữ tắt. |
| 108 · BE-16, FE-14 | Dùng một state machine máy chủ. `POST shipments/{id}/transitions` dự kiến: expectedVersion, requestId, trạng thái đích và lý do hợp lệ. Kiểm quyền, khóa dòng và xác nhận bàn giao thực tế; `PICKUP` cùng transaction với trạng thái/audit, chỉ một lần. Không đủ tồn/cost: cả hai rollback. Bảng DEL dùng cùng nguồn, chỉ đọc và điều hướng; mặc định 7 ngày gồm hôm nay theo giờ VN; cảnh báo tồn đọng toàn kỳ, không đoán quá hạn khi thiếu mốc, không lộ tiền qua số liệu drilldown. |
| 109 · BE-16, Sổ quỹ | Chỉ xác nhận COD khi vận đơn giao thành công và đã thực nhận. Một handler INV/SHIP: chọn nhiều vận đơn, kiểm trùng theo ID/yêu cầu, khóa theo thứ tự và xác thực tài khoản/còn phải thu. COD dự kiến là nghĩa vụ, không phải PT; khi thu, PT bằng số thu hộ, PC riêng bằng phí hãng đã trừ; số ròng đúng số tiền thực vào quỹ. Ví dụ nghĩa vụ 330.000₫, nhận ròng 270.000₫, phí bị trừ 30.000₫: PT 300.000₫, PC 30.000₫, còn nợ 30.000₫. Thiếu vẫn nợ; dư không tự nhận/bù. Chuyển hoàn ghi lượng tốt theo dòng bằng `DELIVERY_RETURN`, giá vốn lần xuất, trừ phần đã hoàn qua cả hai luồng; lượng thiếu/mất/hỏng ghi chênh lệch và lý do, không vào kho. COD chưa thu giảm đúng phần hoàn; nếu đã thu thì Admin lập PC thủ công tham chiếu vận đơn, không tự hoàn. Không tích hợp hãng, QR, đối soát tự động hay trang Dòng tiền. |
| 110 · DB-09, API-04 và hồi quy | Kiểm trước/sau tồn, giá vốn, hóa đơn, vận đơn, nợ và Sổ quỹ trong PostgreSQL cô lập; luồng Chromium thực, ma trận quyền API/UI, thu hồi quyền, replay/tranh chấp và rollback giữa transaction. Không đóng mã Schedule chỉ vì test DEV. |

### Cổng kiểm tối thiểu xuyên chặng

- [ ] Tồn 100, đơn giao 10: lập hóa đơn/vận đơn vẫn 100; hai xác nhận bàn giao đồng thời chỉ một lần xuất còn 90; giao lại vẫn 90. Thử thiếu tồn và stale version, không mất trạng thái/tiền.
- [ ] Thực nhận 8/10 còn tốt: tồn thành 98, giá vốn từ movement xuất, 2 thiếu/hỏng giữ ngoài tồn; gửi lại không cộng thêm. Không nhập 11, không cấp lại lượng đã hoàn/trả; thử không nhận hàng tốt (0, ghi đủ lý do).
- [ ] Hủy trước xuất giữ ID và audit; lỗi hoàn tiền/đảo nợ thì toàn bộ rollback; cấn cọc trở về Phiếu đặt khi hủy nguồn. Hủy sau xuất bị API chặn, không chỉ ẩn nút.
- [ ] Giao thành công không sinh PT. Kiểm phần thu nhiều đơn, nhiều lần, phí 0 và phí tách PC, đúng ngày xác nhận giờ VN, lỗi một bút toán không để sót tiền, cùng request chỉ một lần. Không biến phí giao hàng thành doanh thu.
- [ ] Admin/Staff và quyền lượng, tiền, PII, phân công, đổi trạng thái, thu COD, export tách biệt. Khởi đầu thử Admin-only cho tới khi ma trận Staff được áp dụng ở API, truy vấn con, chi tiết và xuất. Không lộ trường cấm qua lọc, tổng, lỗi hoặc URL. Có dữ liệu không đầy đủ thì hiện chưa có nguồn, không biến thành 0.
- [ ] Hồi quy bán tại quầy vẫn xuất kho ngay, không sinh vận đơn; đổi mặc định không sửa nháp/chứng từ đang mở. Không đụng dữ liệu thật.

Git dự kiến: `feature/store-delivery-foundation` (105–107); `feature/store-delivery-workflow` (108–110) phụ thuộc nền, cập nhật nhánh đích khi PR nền đã hợp nhất. Mỗi chặng một commit; trước mắt chỉ commit tài liệu local, không mở PR hoặc merge.
