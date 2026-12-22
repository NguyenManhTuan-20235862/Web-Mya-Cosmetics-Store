# Chặng 74: Kiểm kê Quản lý tiền tệ

Mốc rà soát: `main` tại `30efd5a`, sau PR #13. Chặng 74 chỉ đọc mã nguồn và chốt phạm vi; không kiểm thử bằng dữ liệu thật và không thay đổi ứng dụng.

Nguồn: [SCR-SETTINGS-CURRENCY-001](../../../docs-spec/02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md), [ADR 0015](../../adr/0015-settings-pending-disposition.md), [ADR 0010](../../adr/0010-cost-contract.md), [ADR 0018](../../adr/0018-pending-resolution.md), DEC-SET-006 và IMP2-D15. ADR thắng đề xuất gốc về tùy chỉnh thập phân và luồng lưu.

**Đã nghiệm thu chặng 74–76 ngày 19/12/2026.** Xem [kết quả, giới hạn XLSX và phần BE-33 còn mở](stage-76-currency-verification.md). Các quyết định dưới đây giữ nguyên theo thời điểm kiểm kê.

## Checklist 60 quyết định

Các dòng là kết quả đối chiếu/phân công, không phải tiêu chí đã chạy thử. **Nền**: đã thấy trong mã nguồn, còn kiểm hồi quy. **ADR**: ràng buộc cố định hoặc thay nội dung cũ. **Biên/Hoãn**: không mở chức năng mới và không tính là đã nghiệm thu.

| Câu | Kết luận triển khai |
|---:|---|
| 01 | 75/76 · Chỉ Admin; chặn Staff vào URL trực tiếp và không lộ qua điều hướng. |
| 02 | Nền · Chỉ VND; không thêm mã tiền hay đối tượng tiền tệ trong DB. |
| 03 | 75 · VND là quy tắc hệ thống từ lúc khởi tạo; không seed bản ghi chỉ để đọc. |
| 04 | ADR · Không đổi tiền tệ mặc định. |
| 05 | ADR · Không dropdown tiền tệ. |
| 06 | ADR · Không thêm ngoại tệ. |
| 07 | ADR · Không sửa tỷ giá. |
| 08 | ADR · Không API tỷ giá. |
| 09 | ADR · Không mở thanh toán ngoại tệ. |
| 10 | ADR · Không lịch sử tỷ giá. |
| 11 | ADR thay thế · Không có tùy chỉnh 0–4 chữ số. |
| 12 | 75 · Tiền nguyên hiển thị 0 chữ số thập phân, cố định. |
| 13 | 75 · Định dạng Việt Nam, nhất quán cho trường tiền được chọn. |
| 14 | 75/76 · Nhóm nghìn bằng dấu chấm; ví dụ 1.234.567. |
| 15 | 75/76 · Chỉ trường đơn giá/giá vốn chính xác có dấu phẩy phần lẻ. |
| 16 | 75 · Hậu tố ₫ hoặc VND theo ngữ cảnh hiện tại. |
| 17 | 75 · Ô trong cột đã ghi VND không lặp ký hiệu. |
| 18 | 75/76 · Dấu trừ ở đầu; giữ được số âm có phần nguyên bằng 0. |
| 19 | 75/76 · 0 là một giá trị; không đánh đồng với null/chưa có giá. |
| 20 | 75/76 · Bỏ số 0 dư ở đuôi phần lẻ, giữ chữ số có nghĩa. |
| 21 | ADR thay thế · Ví dụ tĩnh; không có form hoặc xem trước chỉnh sửa. |
| 22 | 76 · Chứng từ không viết tắt; không sửa trục biểu đồ. |
| 23 | Nền/ngoại lệ · Đối chiếu Numeric và BIGINT hiện có; không đổi schema. |
| 24 | Nền/76 · Không dùng float để tính tiền; kiểm phạm vi chuyển Number chỉ để trình bày/xuất. |
| 25 | Nền/75 · Giá bán và bảng giá là VND nguyên, không đổi hợp đồng. |
| 26 | Nền/76 · WAC và đơn giá nhập giữ độ chính xác; không ép về VND nguyên. |
| 27 | Nền/ngoại lệ · WAC dùng numeric(18,6); typmod đơn giá nhập cần theo dõi riêng. |
| 28 | 76 · Định dạng không ghi ngược hay làm tròn giá vốn trong DB. |
| 29 | Nền/76 · Kiểm tiền phải trả, công nợ và phiếu chi gắn nhập hàng theo API thật. |
| 30 | 76 · Kiểm đúng điểm làm tròn được định nghĩa; không đổi nơi làm tròn. |
| 31 | Nền/76 · Kiểm HALF_UP bằng fixture, kể cả giá trị sát ngưỡng. |
| 32 | Nền/76 · Tổng phần giảm giá được phân bổ phải đúng tổng phiếu. |
| 33 | Nền/76 · Phần dư theo ADR 0018 và thuật toán hiện hành; không đổi thứ tự. |
| 34 | Biên/76 · Giá đã định dạng không được đưa ngược vào tính toán; Báo cáo chưa nghiệm thu. |
| 35 | 76 · Không ghi DB, không migration trong cụm trình bày. |
| 36 | 76 · Giữ nguyên chứng từ lịch sử; không tính hoặc kết xuất lại hàng loạt. |
| 37 | 75/76 · Hàng hóa: tách giá bán nguyên với WAC và giá vốn thẻ kho. |
| 38 | 75/76 · Thiết lập giá: giá chung/bảng phụ và giá 0; không đổi Origin. |
| 39 | 75/76 · Kiểm kho: giữ quy tắc hiển thị chênh lệch đã có và snapshot chính xác. |
| 40 | 75/76 · Nhập/trả hàng nhập: đơn giá chính xác, tổng phiếu VND nguyên. |
| 41 | Biên/76 · Kiểm dữ liệu bán/Bán tại quầy có thật nếu dùng fixture; không đóng màn preview. |
| 42 | Hoãn · COD/phí giao hàng theo cụm giao hàng, chưa tuyên bố nghiệm thu. |
| 43 | Biên/76 · Kiểm công nợ NCC đã post; công nợ khách hàng theo cụm riêng. |
| 44 | Biên/76 · Kiểm phiếu chi nhập hàng gắn Sổ quỹ; không bật màn hay nghiệp vụ mới. |
| 45 | Hoãn · Tổng quan/Báo cáo kiểm khi nối dữ liệu thật; không sửa formatter dùng cho chỉ số chung. |
| 46 | 76 · Kiểm PDF từ snapshot, tổng thanh toán VND nguyên; không sửa mẫu in lịch sử. |
| 47 | 76 · Bảo toàn ô số XLSX trong phạm vi chính xác; xử lý ngoại lệ độ lớn như ghi bên dưới. |
| 48 | 75/76 · Không dùng formatter tiền với số lượng, %, hệ số, trọng lượng. |
| 49 | ADR thay thế · Một chính sách cố định phạm vi cửa hàng, không bảng cấu hình có thể lưu. |
| 50 | ADR · Admin và Staff thấy cùng quy tắc tiền ở màn nghiệp vụ có quyền. |
| 51 | ADR · Không tùy chỉnh định dạng từng người dùng. |
| 52 | ADR thay thế · Ví dụ tĩnh thay cho xem trước theo lựa chọn. |
| 53 | ADR thay thế · Không nút Lưu và không autosave. |
| 54 | ADR thay thế · Không nút Bỏ qua vì không có bản nháp. |
| 55 | ADR thay thế · Không nhắc chưa lưu vì không có thao tác ghi. |
| 56 | ADR thay thế · Không luồng lưu rồi reload/đăng nhập lại. |
| 57 | ADR thay thế · Không endpoint cập nhật, kể cả Admin; chỉ bảo vệ quyền xem. |
| 58 | ADR thay thế · Không sự kiện audit sửa cấu hình khi không có luồng ghi. |
| 59 | ADR thay thế · Không trường người sửa/thời điểm lưu giả. |
| 60 | ADR thay thế · Không lỗi lưu vì không có thao tác lưu. |

## Năm mục Pending gốc

| Mã | Cách xử lý |
|---|---|
| PENDING-01 | Không dropdown, chỉ VND (ADR 0015). |
| PENDING-02 | Không lưu cấu hình, không có thông báo thành công/lỗi lưu (ADR 0015). |
| PENDING-03 | Đã có hợp đồng precision/scale (ADR 0015 và 0010); khác biệt schema thực tế bên dưới không được âm thầm coi là đạt. |
| PENDING-04 | Chỉ hồi quy các mẫu đang chạy, tổng VND nguyên và snapshot cũ; không chuẩn hóa hàng loạt hoặc giả định quy tắc riêng của mẫu chưa xây. |
| PENDING-05 | Theo ADR 0010: khi tồn trước ≤ 0, giá vốn mới nhận đơn giá vốn nhập; không thay quy tắc tồn âm hay tự sửa dữ liệu cũ. |

## Kiểm kê và ranh giới Chặng 75

| Khu vực | Bằng chứng và quyết định |
|---|---|
| Điều hướng | `apps/web/src/app/routes.tsx` chưa có route Tiền tệ; `features/attributes/SettingsSidebar.tsx` chứa mục lục và tìm kiếm bỏ dấu. Dùng cùng cơ chế, cập nhật mục Thiết lập và chặn Staff/dán URL trực tiếp theo mẫu trang Thiết lập đang chạy. |
| Giá bán, bảng giá | `product-catalog.ts`, `ProductTable.tsx`, `PriceListItems.tsx` và `UnitSetupEditor.tsx`: kiểm riêng các ô giá chỉ đọc; giữ nhãn VND, giá 0, giá trống, bộ lọc và parser ô nhập. Migration 005/012/017 dùng BIGINT với giới hạn 999.999.999.999, không phải numeric(18,0); trong giới hạn này chuyển sang Number không mất giá trị nguyên. Không đổi kiểu lưu/giới hạn trong cụm này. |
| Giá vốn và nhập hàng | `StockBalanceCost.tsx`, `StockLedgerDialog.tsx`, `receiving/receipt-workspace.ts`, renderer PDF phiếu nhập: phần nguyên dùng BigInt ở những formatter chuỗi đã kiểm; phân biệt tổng VND với đơn giá/giá vốn có tối đa 6 số lẻ. Migration 010 và 027 có numeric(18,6) cho giá vốn; 026 lưu đơn giá nhập dưới dạng numeric không khóa typmod, hợp đồng snapshot cho đến 6 số lẻ (luồng nhập cũ chỉ nguyên). Không ép typmod trong PR hiển thị: trước khi sửa schema riêng phải đối chiếu hai luồng, biên phần nguyên, dữ liệu cũ và khả năng rollback. |
| Tổng tiền và chi phí kho | Migration 021/022/027/029/030 có nhiều trường tổng giao dịch, công nợ, thanh toán numeric(18,0); migration 030 có giá trị vốn/chênh lệch nội bộ numeric(30,6), không đổi. `receipt-workspace-money.ts` dùng BigInt và phân bổ giữ tổng. `StocktakeDirectory.tsx` làm tròn chênh lệch khi hiển thị; không chuyển cách làm tròn sang các trường đơn giá. |
| Xuất dữ liệu | `common-export/table-export.ts` ghi JS number thành ô số, chuỗi thành ô text. Rà từng cột ghi tiền và xác minh XML; Excel chỉ đảm bảo 15 chữ số có nghĩa. Không biến số tiền lớn thành JS Number hoặc đưa dấu nhóm nghìn vào giá trị ô để đạt tiêu chí bề ngoài. Nếu dữ liệu hợp lệ vượt khả năng biểu diễn, ghi ngoại lệ và không thay kiểu xuất hoặc làm mất số âm thầm. |
| Màn chưa nối thật | Các `*Preview` của Khách hàng, Hóa đơn, Báo cáo và Sổ quỹ không phải bằng chứng nghiệp vụ. Chỉ kiểm phần API thật đã dùng, như bút toán công nợ và phiếu chi khi nhập; các điểm COD, báo cáo thật, chứng từ bán chờ cụm tương ứng. |

**Hợp đồng dự kiến:** trang Admin chỉ đọc chính sách cố định VND và ví dụ `1.234.567`. Không cần endpoint, migration, ghi nhật ký hay thay OpenAPI chỉ để trả hằng số; áp dụng bảo vệ quyền ở đường dẫn và menu, các quyền API nghiệp vụ vẫn giữ nguyên. FE-30 triển khai ở Chặng 75. BE-33 chỉ có thể chốt phạm vi quy tắc và kiểm hồi quy những API thật; không đánh dấu tất cả schema đã đạt hoặc biến các sai khác thành việc sửa migration trong PR này. API-03 không đổi nếu không phát sinh hợp đồng REST.

**Formatter:** ưu tiên hai hàm trình bày tách biệt: tiền VND nguyên và decimal chính xác từ chuỗi. Không thực hiện tính toán trong formatter; bảo toàn null/0 và dấu âm. Chỉ đổi call site hiển thị đã xem rõ loại dữ liệu, không thay parser, quantity/UOM, logic giá Origin hay số liệu tài chính. PDF dùng renderer hiện có ở cụm này; chỉ thay nếu kiểm hồi quy chứng minh thay đổi không chạm snapshot/mẫu cũ.

## Cổng Chặng 76

- Admin mở từ menu, tìm có/không dấu, mở trực tiếp; Staff không có mục và bị chặn khi vào thẳng. Không có form, action ghi hay cài đặt theo người dùng.
- Bảng vàng: 0, null, -1.234.567, 1.234.567, số nguyên dạng chuỗi trên giới hạn JS Number, đơn giá có 1–6 số lẻ, dấu âm dưới một đơn vị, và giá vốn có đuôi 0; kiểm số lượng/phần trăm/UOM không đổi.
- Fixture mua và trả, chênh lệch kiểm kho, giảm giá chia nhiều dòng, tổng công nợ/phiếu chi và WAC trước/sau; dùng dữ liệu thử. Kiểm PDF cũ/mới và ô số của XLSX. Ghi rõ luồng thật, luồng hoãn và sai khác schema chưa xử lý.
- Không có deploy, migration nghiệp vụ, đồng bộ Origin hoặc ghi dữ liệu thật. TEST-10 chỉ ghi đạt các ca đã chạy; DOC-02/PM-15/REV-02 là việc sau cụm, chưa bắt đầu.
