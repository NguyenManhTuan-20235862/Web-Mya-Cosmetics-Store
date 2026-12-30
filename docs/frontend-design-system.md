# Design system frontend của Mya

Bộ chuẩn v1 cho website quản lý kho Mya. Dùng tiếng Việt, giao diện sáng và màu chính xanh dương. Lấy trình tự thao tác kho và mật độ thông tin làm tham chiếu từ khảo sát KiotViet. Xem phạm vi nghiệp vụ trong [đặc tả quản lý kho](kiotviet-inventory-spec.md).

## 1. Màu theo vai trò

| CSS custom property | Giá trị | Dùng cho |
|---|---|---|
| `--mya-color-page` | `#F8FAFC` | Nền vùng làm việc |
| `--mya-color-surface` | `#FFFFFF` | Form, bảng, bộ lọc, hộp thoại |
| `--mya-color-nav` | `#FFFFFF` | Nền thanh điều hướng |
| `--mya-color-text` | `#0F172A` | Nội dung chính và tiêu đề |
| `--mya-color-text-muted` | `#475569` | Chữ phụ, mô tả và placeholder |
| `--mya-color-primary` | `#1D4ED8` | Nút chính và liên kết thao tác |
| `--mya-color-primary-hover` | `#1E40AF` | Nút chính khi hover hoặc nhấn |
| `--mya-color-on-primary` | `#FFFFFF` | Chữ và icon trên nút chính |
| `--mya-color-border` | `#E2E8F0` | Viền panel và đường chia hàng |
| `--mya-color-control-border` | `#7C8BA1` | Viền nhận diện ô nhập và nút phụ |
| `--mya-color-focus` | `#3B82F6` | Viền focus bàn phím trên nền sáng |
| `--mya-color-table-header` | `#F1F5F9` | Nền tiêu đề cột |
| `--mya-color-row-hover` | `#F8FAFC` | Nền hàng hoặc nút phụ khi hover |
| `--mya-color-selected` | `#EFF6FF` | Nền hàng được chọn và mục đang mở |
| `--mya-color-disabled-surface` | `#F1F5F9` | Nền control vô hiệu hóa |
| `--mya-color-disabled-text` | `#64748B` | Chữ và icon khi vô hiệu hóa |
| `--mya-color-draft-text` / `--mya-color-draft-surface` | `#92400E` / `#FEF3C7` | Nhãn Phiếu tạm |
| `--mya-color-posted-text` / `--mya-color-posted-surface` | `#166534` / `#DCFCE7` | Nhãn Đã nhập hàng và phản hồi thành công |
| `--mya-color-error-text` / `--mya-color-error-surface` | `#B91C1C` / `#FEE2E2` | Lỗi nhập liệu, phản hồi lỗi và thao tác nguy hiểm dạng chữ |
| `--mya-color-running-text` / `--mya-color-running-surface` | `#1E40AF` / `#DBEAFE` | Trạng thái đang chạy, như Đang giao hàng |
| `--mya-color-cancelled-text` / `--mya-color-cancelled-surface` | `#475569` / `#F1F5F9` | Đã hủy, Ngừng kinh doanh |
| `--mya-color-stock-low` / `--mya-color-stock-none` | `#D97706` / `#FCA5A5` | Thước tồn: sắp hết và hết hàng. Chỉ tô thước, không dùng cho chữ. |
| `--mya-color-booking` / `--mya-color-booking-hover` / `--mya-color-booking-surface` | `#C2410C` / `#9A3412` / `#FFF7ED` | Tab và nút của phiếu đặt trong màn bán hàng |

Xanh lá chỉ dùng cho nghĩa hoàn thành. Mỗi vùng thao tác có một nút nền xanh dương.

## 2. Font và định dạng

Dùng `--mya-font-ui: "Inter Variable", Inter, "Segoe UI", system-ui, sans-serif`. Font Inter được đóng gói cùng ứng dụng qua `@fontsource-variable/inter`, không tải từ dịch vụ ngoài. Dùng chung font này cho nút, ô nhập và bảng. Giữ cỡ chữ gốc theo trình duyệt, khai báo cỡ chữ bằng `rem` và chiều cao dòng theo tỷ lệ. Các giá trị trong bảng tương ứng cỡ gốc 16 px.

| Vai trò | Cỡ chữ / dòng / đậm |
|---|---|
| Tiêu đề trang | 22 px / 30 px / 600 |
| Tiêu đề phần hoặc hộp thoại | 18 px / 24 px / 600 |
| Nội dung, bảng và trường nhập | 14 px / 20 px / 400 |
| Nút, điều hướng đang chọn và nhãn trường | 14 px / 20 px / 600 |
| Tiêu đề cột và nhãn trạng thái | 12 px / 16 px / 600 |
| Chú thích | 12 px / 16 px / 400 |

Căn phải cột số lượng, đơn giá và thành tiền, dùng `font-variant-numeric: tabular-nums`. Trình bày số và tiền VND theo locale `vi-VN`. Ngày giờ viết ngày trước, giờ sau, năm bốn chữ số (`28/12/2026 14:40`), lấy từ `apps/web/src/shared/date-time.ts`. Độ đậm cao nhất là 600, không dùng chữ nghiêng. Giữ độ chính xác của số lượng và tiền theo hợp đồng API. Kiểm tra dấu tiếng Việt và khả năng phóng to chữ trong trình duyệt.

## 3. Kích thước, bố cục và chuyển động

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--mya-space-1` đến `--mya-space-6` | 4, 8, 12, 16, 20, 24 px | Khoảng cách và padding thường gặp theo thứ tự |
| `--mya-radius-control` / `--mya-radius-panel` / `--mya-radius-dialog` / `--mya-radius-badge` | 8 / 10 / 12 / 6 px | Ô nhập, panel, hộp thoại và nhãn trạng thái |
| `--mya-radius-pill` / `--mya-radius-mark` | 24 / 2 px | Nút chọn dạng viên thuốc, công tắc; ô màu và thanh nhỏ trong biểu đồ |
| `--mya-size-header` | 52 px | Chiều cao header |
| `--mya-border-width` | 1 px | Đường viền thường |
| `--mya-focus-width` / `--mya-focus-offset` | 3 / 3 px | Viền focus và khoảng cách với control |
| `--mya-size-control` / `--mya-size-action-prominent` | 36 / 44 px tối thiểu | Control thường và nút chính của form |
| `--mya-size-table-header` / `--mya-size-table-row` | 40 / 46 px tối thiểu | Đầu bảng và hàng dữ liệu của mọi danh sách từ 768 px; dưới mức đó hàng thành thẻ, cao theo nội dung. Bảng con trong chi tiết thấp hơn, 42 px. Hàng giãn khi nội dung xuống dòng. |
| `--mya-size-icon` / `--mya-size-icon-emphasis` | 16 / 20 px | Icon trong bảng và icon ở nút hoặc điều hướng |
| `--mya-size-content` / `--mya-size-filter` | 92 / 14 rem | Chiều rộng tối đa của khung nội dung và chiều rộng bộ lọc bên trái danh sách khi đủ chỗ |
| `--mya-shadow-overlay` | `0 8px 24px rgb(15 23 42 / 12%)` | Hộp thoại, popover và menu nổi |
| `--mya-shadow-bar` / `--mya-shadow-sheet` / `--mya-color-overlay` | xem `tokens.css` | Thanh bám đáy, trang giấy của báo cáo, lớp phủ sau hộp thoại |
| `--mya-motion-fast` / `--mya-motion-standard` | 120 / 180 ms | Đổi trạng thái và mở panel. Dùng `ease-out`. |

Màn đăng nhập gồm màn chào của Store (`login.css`) và trang Keycloak (`infra/keycloak/themes/mya`), dùng chung bố cục: kệ hàng một bên, biểu mẫu một bên, từ 960 px. Hẹp hơn thì kệ thành dải trên đầu. Đổi bố cục hoặc hình thì sửa cả hai nơi.

- Menu chính dùng header chung cho ứng dụng và bản xem thử, cao 52 px. Từ `64rem`, xếp một hàng: thương hiệu, liên kết điều hướng, nút Bán hàng, Thiết lập và tài khoản. Menu con và menu tài khoản mở bằng bấm chuột hoặc bàn phím. Dưới `90rem` ẩn tên thương hiệu và tên tài khoản. Dưới `64rem`, thu gọn bằng nút có nhãn **Menu** và giữ nút Bán hàng hiển thị. Dưới `48rem`, form một cột, bảng cuộn trong vùng nội dung.
- Từ `48rem` đến dưới `75rem`, giữ khu vực làm việc rộng và mở bộ lọc khi cần. Từ `75rem`, danh sách có thể đặt bộ lọc bên trái và bảng bên phải. Form nhập có thể chia vùng dòng hàng với vùng thông tin phiếu. Cột bên trái thuộc màn danh sách khi cần bộ lọc.
- Padding ngang vùng nội dung 16 px ở màn hẹp và 20 px khi đủ chỗ. Toolbar, bảng và tiêu đề cùng trục căn lề. Cho phép trường tên hàng xuống dòng và giữ thao tác chính truy cập được khi bảng cuộn.
- Tôn trọng `prefers-reduced-motion`. Trạng thái thao tác vẫn rõ khi bỏ hiệu ứng chuyển động.

## 4. Mẫu component và trạng thái

| Thành phần | Quy ước |
|---|---|
| Điều hướng | Mục đang mở có dấu chỉ báo và `aria-current="page"`. Menu thu gọn công bố trạng thái mở, đóng bằng Escape và đưa focus về nút Menu. Mục hiển thị theo quyền truy cập và đường dẫn đã có. |
| Nút | Mỗi nhóm thao tác có một nút chính. Nút phụ dùng nền surface, chữ primary và viền control. Dùng token hover, focus và disabled tương ứng. Trạng thái đang gửi giữ nhãn dễ hiểu và chặn gửi lặp. |
| Trường nhập | Có nhãn hiển thị, mô tả lỗi gắn với trường và focus rõ khi đi bằng Tab. Dùng chữ lỗi kèm trạng thái lỗi. Giữ dữ liệu đã nhập khi lưu thất bại. |
| Bảng | Dùng tiêu đề cột, căn số phải, vùng cuộn riêng khi hẹp. Hàng chọn có màu nền và chỉ dấu chọn. Dùng trạng thái đang tải, rỗng, lỗi và thiếu quyền phù hợp màn hình. |
| Nhãn trạng thái | Hiển thị chữ như **Phiếu tạm** và **Đã nhập hàng** trên cặp màu đã quy định. |
| Hộp thoại | Dùng cho thao tác cần xác nhận. Có tiêu đề, quản lý focus khi mở, hỗ trợ Escape khi có thể đóng và trả focus về nút mở khi đóng. |
| Thông báo và lỗi | Lỗi cần sửa đặt cạnh trường hoặc nhóm thao tác. Thông báo thành công xuất hiện theo kết quả của luồng. Bản demo dùng dữ liệu mẫu có nhãn rõ. |

Ở form phiếu nhập, **Hoàn thành** dùng biến thể chính, **Lưu tạm** dùng biến thể phụ. Chỉ dùng trạng thái **Đã nhập hàng** khi nghiệp vụ xác nhận thành công.

### Hai mẫu trang làm việc

Kiểu dùng chung nằm ở `apps/web/src/styles/work-page.css`. Trang mẫu là Nhà cung cấp (danh sách) và Lập phiếu nhập (form). Hàng hóa, Nhập hàng, Trả hàng nhập, Kiểm kho, Thiết lập giá, Hóa đơn, Trả hàng, Đặt hàng, Vận đơn, Quản lý giao hàng, COD, Khách hàng, Nhân viên, Sổ quỹ và Báo cáo dùng cùng hai mẫu này. `.work-page` phải là con trực tiếp của `.content` thì trang mới vừa khít màn hình.

- **Danh sách:** `.work-page` gồm `.work-bar` (tên trang, nút Bộ lọc, ô tìm, thao tác, nút tạo) và `.work-body`. Bên trong là `.work-filter` ẩn hiện được và `.work-frame` chứa bảng. `.work-table` giữ tiêu đề cột và hàng tổng `.work-total` khi cuộn. Phân trang dùng `ListPagination` ở đáy khung; API không trả tổng số dòng thì dùng `ListStepper`, bỏ `pageSize` khi API trả số dòng cố định. Bộ lọc mở sẵn từ `75rem`. Ô tìm kèm tìm nâng cao, nút Bộ lọc và khối báo lỗi có nút thử lại lấy từ `apps/web/src/app/WorkSearch.tsx`.
- **Chi tiết trong bảng:** ô `.work-detail-cell` nằm ngay dưới dòng, có vạch xanh 3 px bên trái, tab ở trên, nút thao tác ở dưới. Phần chi tiết chứng từ dùng `.work-detail`: `.work-facts` cho thông tin (người bán và nút sửa là một mục trong khối này, lấy từ `SellerEdit`), `.work-inset` bọc bảng con, `.work-totals` cho tổng, `.work-detail-actions` cho nút. Nút hủy thêm `.work-danger` để đứng cuối và có chữ đỏ.
- **Khối dùng chung khác:** `.work-badge` cho trạng thái (`data-tone="success"`, `"info"`, `"warning"` cho việc còn chờ xử lý, hoặc `"error"`), `.work-strip` cho dải số tổng, `.work-tabs` cho tab trong chi tiết, `.work-fold` cho phần thu gọn. Form dùng `.work-form` với lưới ô `.work-fields`; ô chiếm cả hàng thêm `.work-wide`. Bộ lọc danh sách áp dụng ngay khi chọn; thời gian dùng `app/FilterDate.tsx`, lựa chọn ít dùng `.filter-pills`.
- **Trang thiết lập:** dùng `.goods-settings-layout` cùng `SettingsSidebar`. Trang con của hàng hóa (đơn vị tính, thuộc tính, nhóm hàng, thương hiệu, vị trí) cũng nằm trong menu này. Mục Giao hàng và Sổ quỹ chỉ hiện khi phiên có quyền Sổ quỹ.
- **Cột bảng:** `.numeric` cho số, `.work-code` cho mã và ngày giờ (không ngắt dòng), `.work-text` cho tên dài (giữ đủ rộng trên điện thoại).
- **Danh sách bán hàng:** Đặt hàng, Hóa đơn, Trả hàng, Vận đơn, Sổ quỹ và Khách hàng dùng chung `app/WorkTable.tsx`: cột lưu theo tài khoản, dấu sao, chọn dòng, hàng tổng và chi tiết bung. Màn chỉ khai báo các cột vẽ được; cột máy chủ có mà màn chưa có dữ liệu thì không đưa vào hộp chọn. Hộp cột là `app/WorkColumns.tsx`. Đổi bộ lọc thì bỏ các dòng đang chọn.
- **Lọc nhiều giá trị:** dùng `app/CheckList.tsx` (`.work-picks`), không dùng `select multiple`. Từ 9 lựa chọn có ô tìm. Hai người trùng tên mới gắn thêm mã ngắn.
- **Bảng trên điện thoại:** bảng danh sách thêm `data-cards` và `data-label` cho từng ô. Dưới `48rem` mỗi dòng thành một thẻ hai cột, tên cột nằm trên giá trị, không phải vuốt ngang. Bảng Hàng hóa có mỗi SKU một `tbody` nên thêm kiểu riêng trong `product-list.css`, giữ ô **Chọn cả trang** ở đầu. Bảng con trong chi tiết chứng từ và nhà cung cấp cũng dùng `data-cards`; dòng hàng lấy tên làm tiêu đề bằng `.work-wide.work-line-name`. Thẻ chứng từ có mã làm tiêu đề, trạng thái hoặc số tiền (`.work-aside`) nằm cạnh mã. Thẻ người (Khách hàng, Nhân viên) lấy tên làm tiêu đề bằng `lead` của `WorkTable` hoặc lớp `.work-lead`. Cột tên dài thêm `.work-wide` để chiếm trọn hàng.
- **Hộp thoại có form:** `.dialog-wide` (48 rem) cho form dài, `.dialog-table` (63 rem) cho hộp có bảng rộng. Hàng nút dùng `.dialog-foot`: bám đáy hộp, nút chính ở ngoài cùng bên phải, lỗi lưu hiện ngay trên nút; nút lưu rồi làm tiếp có `value="continue"` thì nằm bên trái. Form hàng hóa thêm `.product-form` để chia hai cột từ `48rem`, theo thứ tự thông tin chính, giá, tồn, đơn vị, ảnh. Nút đóng không lưu ghi **Bỏ qua**; nút xác nhận hủy, xóa hoặc ngừng dùng `.button.danger`. Có nội dung chưa lưu thì hỏi bằng `DiscardNotice`, lúc đó hàng nút tự ẩn. Nút chính bị khóa vì thiếu dữ liệu thì ghi còn thiếu gì ở `.dialog-foot-note`. Ô chọn tệp dùng `.file-button`, tên tệp đặt cạnh nút trong `.file-row`, không để chữ mặc định của trình duyệt.
- **Trang lỗi:** `app/RouteError.tsx` thay trang lỗi mặc định khi một màn không vẽ được, có nút Tải lại trang.
- **Ô tiền:** dùng `app/MoneyInput.tsx`, hiện dấu chấm phân nhóm khi gõ; giá trị gửi đi chỉ có chữ số, phần lẻ dùng dấu chấm thập phân. Ô không nhận số âm nhưng cần báo lỗi thì thêm `signed inputMode="numeric"`, vì mặc định ô bỏ qua dấu trừ.
- **Trang đăng nhập:** giao diện Keycloak `mya` ở `infra/keycloak/themes/mya`, kế thừa `keycloak.v2`. Các trang hai lớp cũng ở đây và chỉ dùng hai tên gọi: **mã trên điện thoại** và **mã khôi phục**. CSS ghi lại giá trị token vì trang này không nạp được CSS của Store; `tests/unit/login-theme.test.ts` kiểm hai bên khớp nhau.
- **Hỏi trước khi làm:** gọi `askConfirm` trong `app/confirm.tsx`, không dùng `window.confirm`. Tiêu đề là câu hỏi, nút hành động ghi đúng việc sẽ làm, nút thoát là **Bỏ qua** và nhận focus đầu tiên. Màn đang lập phiếu giữ cú bấm liên kết bằng `holdLink`. Đóng tab trình duyệt vẫn dùng `beforeunload`.
- **Trả focus:** hộp thoại mở bằng state (không có `Dialog.Trigger`) thì trải `{...returnFocus}` từ `app/return-focus.ts` vào `Dialog.Content`, để đóng hộp là focus về nút đã mở. Ô cần nhận focus trước gắn `data-autofocus`, không dùng `autoFocus`.
- **Chữ trên nút thoát:** **Bỏ qua** khi hộp đang nhập hoặc hỏi, **Đóng** khi chỉ xem. **Hủy** chỉ dùng cho hủy chứng từ.
- **Ô trống:** trong bảng ghi "—". Trong hồ sơ dạng nhãn và giá trị ghi "Chưa có".
- **Bản PDF:** `PrintSnapshotLinks` chỉ hiện câu nhắc về số dư khi đã có PDF; chưa có thì ghi "Chưa có bản PDF đã lưu" kèm Kiểm tra lại.
- **Danh sách trong Thiết lập:** Quản lý người dùng và Lịch sử thao tác dùng `.work-bar`, hàng lọc ngang `.settings-filters` nằm trên bảng vì cột trái đã là menu Thiết lập. Đổi lọc là áp dụng ngay.
- **Hỏi lại thao tác bảo mật:** dùng `features/security/ConfirmDialog.tsx`, không dùng hộp của trình duyệt. Tên khối kèm nhãn trạng thái đang lưu; lời hỏi nêu tác động và việc phải nhập lại mật khẩu.
- **Lập phiếu:** bảng hàng bên trái, cột thông tin và tổng tiền bên phải, nút lưu ở đáy cột. Dưới `64rem` xếp một cột, tổng tiền và nút lưu bám đáy màn hình. Dưới `48rem` mỗi dòng hàng thành một thẻ. Kiểu riêng của mẫu này nằm ở `features/receiving/receipt-entry.css`. Lập phiếu nhập có ô Tiền trả NCC; **Hoàn thành** lưu phiếu tạm trước rồi mở hộp xác nhận nhập kho, đóng hộp thì phiếu tạm vẫn còn.
- **Thiết lập:** `.goods-settings-layout` gồm menu trái, `article` ở giữa và mục lục bên phải khi trang dài. Menu chia bốn nhóm Hàng hóa, Giao dịch, Cửa hàng, Hệ thống, khai báo ở `SettingsSidebar.tsx`. Ô tìm thiết lập nằm đầu menu trái; đang tìm thì kết quả thay danh sách trang. Dưới `64rem` menu thành một hàng cuộn ngang, cuộn sẵn tới trang đang mở.
- **Thiết lập giá:** danh sách bảng giá ở trên, bảng so giá ở dưới theo khung danh sách chung; tạo bảng giá mở hộp thoại. Khi so nhiều bảng, mỗi ô giá có một nút biểu tượng: bình thường là Công thức, đang sửa là Lưu giá.
- **Chi tiết hồ sơ và phiếu:** ô tìm dòng chỉ hiện khi phiếu có từ hai dòng. Hồ sơ nhà cung cấp gom các mục trống thành một câu "Chưa có: …".
- **Hàng hóa:** kiểu riêng nằm ở `features/products/product-list.css`. Cột tồn có thước nhỏ khi SKU đặt định mức ít nhất; vạch trắng là mức đó. Thước xám khi đủ, cam khi chạm định mức, đỏ khi hết. Số tồn luôn đi kèm thước.
- **Bán hàng (POS):** `features/orders/pos.css`. Màn chiếm toàn bộ cửa sổ, không có menu chung. Giỏ hàng bên trái, thanh toán bên phải; danh mục hàng ở giữa khi Bán thường hoặc Bán giao hàng. Bán nhanh chọn hàng từ danh sách thả dưới ô tìm. Ô hàng có ảnh, tồn và lượng khách đặt (khi có quyền). Lọc nhóm hàng và chuyển trang chỉ có trên danh mục; Bán nhanh luôn tìm trong toàn bộ hàng. Mỗi dòng trong giỏ có ô ghi chú. Ô tìm cao `44px`, ô số lượng `40px`, nút ghi nhận `56px`, tổng tiền cỡ `38px`. Dưới `85rem` hai cột bên thu hẹp, dưới `64rem` xếp dọc và nút ghi nhận bám đáy. Form Bán giao hàng (`features/delivery/delivery.css`) dùng chung với phần xử lý phiếu đặt.
- **Báo cáo:** mỗi loại báo cáo là một trang con `/reports/...`, chọn nội dung ở **Mối quan tâm** trong cột lọc. Đổi lọc thì tự lập lại; **Làm mới** lập lại bằng số mới nhất. Các pill **Báo cáo** và **Biểu đồ** đổi cách xem. Đầu báo cáo luôn ghi bộ lọc của bản đang xem và cảnh báo làm đổi cách đọc số. Tên hai cột đầu đổi theo báo cáo; cột Mã đứng yên khi cuộn ngang. Biểu đồ chỉ để trục 0 ở giữa khi có số âm.
- **Trả hàng:** nút **Trả hàng** mở hộp chọn hóa đơn rồi lập phiếu trong màn Bán hàng, mỗi phiếu một tab. Tài khoản không có quyền Bán hàng dùng `PosReturnDesk` ngay tại trang Trả hàng.
- **Đặt hàng:** nút **Đặt hàng** mở màn Bán hàng ở chế độ đặt hàng; tài khoản không có quyền Bán hàng dùng form riêng, kiểu ở `features/booking/booking-customer.css`.
- **Tổng quan:** `features/dashboard/dashboard.css`. Trang cuộn tự nhiên: chỉ số bán hàng, chỉ số tồn kho, biểu đồ và xếp hạng bên trái, hoạt động gần đây ở cột phải từ `75rem`. Cột âm và cột dương của biểu đồ dùng cùng một thang.
- Từ `48rem` và khi màn đủ cao, trang vừa khít màn hình, chỉ vùng bảng cuộn. Dưới mốc đó cả trang cuộn.

## 5. Áp dụng và nghiệm thu

- Trong giai đoạn phục dựng từng màn, ưu tiên dựng và duyệt giao diện trên bản xem thử với dữ liệu mẫu. Các điều khiển mới chỉ cần thể hiện hình thức và trạng thái hiển thị. Logic nghiệp vụ, kết nối API và thao tác ghi dữ liệu thật thuộc lượt riêng khi được yêu cầu.
- Tài liệu này là nguồn chuẩn cho giá trị thiết kế. Khi bắt đầu triển khai, đặt custom properties dùng chung tại `apps/web/src/styles/tokens.css` và nạp một lần từ `apps/web/src/styles.css`. Component và Tailwind tham chiếu cùng token. Chuyển các giá trị trùng trong CSS cũ sang token khi sửa thành phần liên quan.
- Tái sử dụng token và biến thể có sẵn trước khi tạo mới. Khi đổi token dùng chung, cập nhật tài liệu và CSS cùng một thay đổi, ghi lý do và kiểm tra các màn đang dùng. Khi dùng Unslop, giữ chuẩn này trong lượt chỉnh UI.
- Dùng bản sáng làm chuẩn nghiệm thu. Kiểm tra tại 390, 768 và 1440 CSS px. Kiểm tra thao tác bằng bàn phím, focus, nội dung dài, cuộn bảng, form nhiều dòng và các trạng thái đang tải, rỗng, lỗi. Kiểm tra thêm phía dưới mốc responsive nếu thay đổi bố cục ở mốc đó.
- Mục tiêu tương phản tối thiểu 4,5:1 cho chữ thông thường, 3:1 cho chữ lớn và chỉ dấu nhận diện control. Cặp chữ/nền chính đạt 6,70:1 cho nút chính, 6,37:1 cho Phiếu tạm và 6,49:1 cho Đã nhập hàng. Kiểm tra tương phản trên component thực tế khi triển khai.
