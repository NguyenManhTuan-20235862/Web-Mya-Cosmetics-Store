# Chặng 93 · ARC-05 và nền Sổ quỹ

- [x] Chủ shop đã nghiệm thu thiết kế ARC-05 ngày 20/12/2026. Xem [kết quả chặng 93–98 và phần còn mở](stage-98-cashbook-acceptance.md).

Mốc khảo sát: main `665127c`, 20/12/2026. Tài liệu thiết kế, không phải nghiệm thu vận hành. [ADR 0013](../../adr/0013-payment-and-cod.md), [ADR 0014](../../adr/0014-cancel-reversal-matrix.md) và [ADR 0016](../../adr/0016-store-origin-integration-business.md) thắng đặc tả lịch sử. Xem [API-04 dự kiến](stage-93-cashbook-api-and-acceptance.md).

## Bằng chứng hiện trạng

- Schedule: ARC-05 dòng 59, API-04 dòng 105, DB-11 dòng 106, BE-15 dòng 107, BE-36 dòng 109, BE-18 dòng 114, FE-16 dòng 116. ARC-05/DB-11/BE-36/BE-18/FE-16 chưa bắt đầu; BE-15/API-04 đang làm. Không đổi bảng lịch chỉ vì có thiết kế.
- Migration 022 lưu quỹ tiền mặt theo kho, phiếu thu hóa đơn POS và phiếu chi trả hàng POS; 027 thêm chi Phiếu nhập và FK từ công nợ NCC. ID, mã PT/PC, số có dấu, người ghi, thời điểm và FK hiện có phải giữ. Trả hàng nhập không tự nhận tiền hoàn. POS tiền mặt thử hiện ghi đủ tổng hóa đơn, nên chỉ bật cấn cọc khi đổi chính đường ghi đó.
- `CashbookPreview` dùng dữ liệu mẫu. Chưa có API Sổ quỹ trong OpenAPI, chưa có quỹ ngân hàng, phân bổ hay chuyển quỹ thật.
- #19/#20 đã ở main khi chặng này bắt đầu. Kiểm thử DEV trước đó chỉ kiểm Phiếu đặt thủ công; không chứng thực luồng Origin hoặc dữ liệu thật.

## Trạng thái và thời điểm ghi

| Luồng | Kho | Tiền/công nợ |
| --- | --- | --- |
| Phiếu đặt nháp → mở → hủy | Không giữ/trừ vật lý. Phiếu mở ảnh hưởng lượng “Khách đặt” dùng tính khả dụng web theo ADR 0016 | Không ghi khi chỉ đổi trạng thái. PT chỉ khi xác nhận khoản cọc đã thực nhận. Admin hủy có cọc: PC hoàn trong cùng giao dịch, hoặc lý do giữ cọc theo ADR. Không bật khi thiếu đường xử lý đã duyệt |
| Phiếu đặt → hóa đơn tại quầy | Kiểm và trừ tại xác nhận, giữ giá/khách snapshot, không xuất âm | Cấn cọc không phải PT. Ghi PT theo tiền mới thật sự nhận; thiếu thành nợ, bắt buộc khách cụ thể. Tiền thối lại không thành nợ có |
| Hóa đơn giao hàng → vận đơn → Đã lấy hàng | Chỉ xuất vật lý tại Đã lấy hàng; sau mốc này không hủy trực tiếp | COD dự kiến là nợ, không phải tiền. Xác nhận COD thủ công ghi đúng số thực thu, phí hãng tách PC khi đã trừ; không tự gọi ngân hàng |
| Hủy hóa đơn chưa xuất | Admin hủy hóa đơn/vận đơn; trả lượng chưa xử lý về phiếu đặt | Xóa nghĩa vụ nợ/COD; hoàn tiền thu trực tiếp bằng PC; giải phân bổ cọc về phiếu, không tự hoàn cọc |
| Đã xuất → trả hàng/chuyển hoàn | Kho chỉ nhận lại hàng đủ điều kiện theo nghiệp vụ | PC khi hoàn tiền thật; cấn nợ không sinh PC. Phiếu nhập/trả hàng nhập giữ chính sách nguồn hiện tại |

Không áp điều khoản website đang dự thảo lên ADR. Không mở COD, trả thiếu, tích hợp ngân hàng, nhập số dư hoặc chế độ bán một phần chỉ vì mô hình có thể mở rộng.

## DB-11: một nguồn tính tiền, không chép lịch sử

1. Mở rộng hai bảng hiện có: quỹ `cashbook_cash_accounts` có CASH/BANK, tiền mặt giữ FK kho, ngân hàng cấp cửa hàng (tên ngân hàng chuẩn hóa/mã danh mục, số tài khoản chuỗi, tên chủ, ghi chú, trạng thái, phiên bản). Một mặc định ngân hàng đang hoạt động; không tìm quỹ thay thế khi quỹ đã chọn không còn hoạt động. Tài khoản mới số dư theo sổ bằng 0 do chưa có giao dịch; không suy số dư thật hoặc nhập 0 cho lịch sử chưa đối chiếu.
2. Giữ `cashbook_cash_entries` là bảng số có dấu duy nhất. UUID phiếu là ID sự kiện bất biến. Dòng mới có loại nguồn, snapshot tên quỹ và hạn chế FK/đảo theo loại. Giữ ID và FK invoice/POS return/Phiếu nhập cũ; nâng schema theo kiểu thêm, không copy hay tạo PT/PC thứ hai. Hiển thị tên tài khoản hiện tại với nhãn tham chiếu khi dữ liệu cũ không có snapshot; không tự biến thành tên lịch sử. Không gộp sổ công nợ vào quỹ.
3. Một lệnh lưu `(actor, operation, requestId)`, fingerprint từ input đã chuẩn hóa. Cùng key/cùng input trả kết quả trước; cùng key khác input trả 409. ID nguồn bên ngoài chỉ được cấp khi có hợp đồng riêng. Không dùng ID hóa đơn làm khóa cho mọi lần thu.
4. Chuyển quỹ một giao dịch có hai vế khác quỹ, số tiền đối dấu, ghi PC/PT từ bộ đếm chung. Hủy bằng cặp đảo, mã gốc không tái sử dụng; tổng quỹ không đổi do chuyển nội bộ. Hủy phiếu lập tay là sửa sai qua ghi đảo, không mô tả là hoàn tiền thật. Phiếu nguồn chỉ được đảo qua module nguồn.
5. Cọc là PT gắn phiếu đặt; hoàn là PC liên kết PT đã nhận, không cao hơn phần còn lại. Phân bổ ghi riêng với FK PT/đích; không chuyển số dư. Tổng đã hoàn + đã phân bổ không vượt tiền nhận; phần phân bổ không vượt số cần thanh toán. Khi hỗ trợ giải phân bổ dùng dòng đảo có dấu, không ghi đè. Không chuyển cọc giữa khách hoặc nguồn.
6. Mốc xác nhận do server cấp, ngày Việt Nam UTC+07, khoảng kỳ nửa mở. Giữ ngày gốc khi hủy, dòng đảo hiệu lực tại lúc hủy, không hồi tố (ADR 0014). Tiền nguyên chính xác `numeric(18,0)`; API chuỗi, tổng chuỗi dùng BigInt. Giới hạn dưới 0 áp theo quỹ đối với lệnh chi mới; khi chưa có chính sách ngoại lệ thì không mở ngoại lệ.

## Transaction, triển khai và rollback

- Nguồn chứng từ trước, quỹ theo UUID ổn định, rồi kho theo thứ tự module inventory nếu có; cấp mã PT trước PC **hoặc** PC trước PT nhưng mọi thao tác dùng cùng thứ tự khi cần cả hai (chốt **PC → PT**). Không để thao tác quỹ đi ngược khóa chứng từ. Tranh chấp hoàn cọc/chuyển hóa đơn cùng khóa phiếu; xác minh số còn lại sau khóa. Audit, counters, chứng từ, tiền, phân bổ và tồn ghi cùng transaction khi thực sự thuộc một nghiệp vụ.
- DDL mở rộng không lấp dữ liệu, kiểm đối chiếu trước/sau theo ID, mã, loại nguồn, số bản ghi và tổng signed từng quỹ. Kiểm tương thích các writer hiện có vốn vẫn khóa quỹ qua cùng bảng. Chỉ mở luồng mới khi tất cả writer đọc chung balance. Đọc theo nguồn phải giữ kiểm quyền và không lộ PII hay giá vốn.
- `down` chỉ khi phần mở rộng chưa có dữ liệu/tùy chỉnh và khóa chống ghi đồng thời. Sau giao dịch mới: tắt tính năng, giữ schema và dữ liệu, sửa tiến; không rollback bằng xóa phiếu. Khi cutover, số cuối PT/PC và số dư mở kỳ cần phê duyệt riêng, không seed từ lịch sử không rõ nguồn. Khóa sổ hoãn theo ADR 0015.

Checklist chặng: [x] khảo sát hiện trạng; [x] sơ đồ trạng thái và điểm phát sinh; [x] hợp đồng dữ liệu, kế hoạch tương thích/rollback; [x] hợp đồng API dự kiến và ca kiểm. DB-11, OpenAPI/clients và nghiệm thu ở các chặng sau.
