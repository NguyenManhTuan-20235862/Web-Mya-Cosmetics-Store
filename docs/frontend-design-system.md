# Design system frontend của Mya

Bộ chuẩn v1 cho website quản lý kho Mya. Dùng tiếng Việt, giao diện sáng và nhận diện xanh của Mya. Lấy trình tự thao tác kho và mật độ thông tin làm tham chiếu từ khảo sát KiotViet. Xem phạm vi nghiệp vụ trong [đặc tả quản lý kho](kiotviet-inventory-spec.md).

## 1. Màu theo vai trò

| CSS custom property | Giá trị | Dùng cho |
|---|---|---|
| `--mya-color-page` | `#F6F7F4` | Nền vùng làm việc |
| `--mya-color-surface` | `#FFFFFF` | Form, bảng, bộ lọc, hộp thoại |
| `--mya-color-nav` | `#E9EFE8` | Nền thanh điều hướng |
| `--mya-color-text` | `#293331` | Nội dung chính và tiêu đề |
| `--mya-color-text-muted` | `#4B5B55` | Chữ phụ, mô tả và placeholder |
| `--mya-color-primary` | `#285547` | Nút chính và liên kết thao tác |
| `--mya-color-primary-hover` | `#1F463A` | Nút chính khi hover hoặc nhấn |
| `--mya-color-on-primary` | `#FFFFFF` | Chữ và icon trên nút chính |
| `--mya-color-border` | `#DCE4DF` | Viền panel và đường chia hàng |
| `--mya-color-control-border` | `#788B82` | Viền nhận diện ô nhập và nút phụ |
| `--mya-color-focus` | `#4C8D7B` | Viền focus bàn phím trên nền sáng |
| `--mya-color-table-header` | `#EFF4F0` | Nền tiêu đề cột |
| `--mya-color-row-hover` | `#F1F5F2` | Nền hàng hoặc nút phụ khi hover |
| `--mya-color-selected` | `#E5F2EB` | Nền hàng được chọn và mục đang mở |
| `--mya-color-disabled-surface` | `#ECEFEC` | Nền control vô hiệu hóa |
| `--mya-color-disabled-text` | `#64726A` | Chữ và icon khi vô hiệu hóa |
| `--mya-color-draft-text` / `--mya-color-draft-surface` | `#875100` / `#FFF3DA` | Nhãn Phiếu tạm |
| `--mya-color-posted-text` / `--mya-color-posted-surface` | `#006045` / `#EDF7F0` | Nhãn Đã nhập hàng và phản hồi thành công |
| `--mya-color-error-text` / `--mya-color-error-surface` | `#982727` / `#FBECEC` | Lỗi nhập liệu, phản hồi lỗi và thao tác nguy hiểm dạng chữ |

## 2. Font và định dạng

Dùng `--mya-font-ui: system-ui, "Segoe UI", sans-serif`. Dùng chung font này cho nút, ô nhập và bảng. Giữ cỡ chữ gốc theo trình duyệt, khai báo cỡ chữ bằng `rem` và chiều cao dòng theo tỷ lệ. Các giá trị trong bảng tương ứng cỡ gốc 16 px.

| Vai trò | Cỡ chữ / dòng / đậm |
|---|---|
| Tiêu đề trang | 24 px / 32 px / 700 |
| Tiêu đề phần hoặc hộp thoại | 18 px / 24 px / 600 |
| Nội dung, bảng và trường nhập | 14 px / 20 px / 400 |
| Nút, điều hướng đang chọn và nhãn trường | 14 px / 20 px / 600 |
| Tiêu đề cột và nhãn trạng thái | 12 px / 16 px / 600 |
| Chú thích | 12 px / 16 px / 400 |

Căn phải cột số lượng, đơn giá và thành tiền, dùng `font-variant-numeric: tabular-nums`. Trình bày số, tiền VND và ngày theo locale `vi-VN`. Giữ độ chính xác của số lượng và tiền theo hợp đồng API. Kiểm tra dấu tiếng Việt và khả năng phóng to chữ trong trình duyệt.

## 3. Kích thước, bố cục và chuyển động

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--mya-space-1` đến `--mya-space-6` | 4, 8, 12, 16, 20, 24 px | Khoảng cách và padding thường gặp theo thứ tự |
| `--mya-radius-control` / `--mya-radius-panel` / `--mya-radius-badge` | 8 / 12 / 6 px | Ô nhập, panel và nhãn trạng thái |
| `--mya-border-width` | 1 px | Đường viền thường |
| `--mya-focus-width` / `--mya-focus-offset` | 3 / 3 px | Viền focus và khoảng cách với control |
| `--mya-size-control` / `--mya-size-action-prominent` | 36 / 44 px tối thiểu | Control thường và nút chính của form |
| `--mya-size-table-header` / `--mya-size-table-row` | 40 / 44 px tối thiểu | Đầu bảng và hàng dữ liệu. Hàng giãn khi nội dung xuống dòng. |
| `--mya-size-icon` / `--mya-size-icon-emphasis` | 16 / 20 px | Icon trong bảng và icon ở nút hoặc điều hướng |
| `--mya-size-content` / `--mya-size-filter` | 92 / 14 rem | Chiều rộng tối đa của khung nội dung và chiều rộng bộ lọc bên trái danh sách khi đủ chỗ |
| `--mya-shadow-overlay` | `0 8px 24px rgb(24 40 34 / 12%)` | Hộp thoại, popover và menu nổi |
| `--mya-motion-fast` / `--mya-motion-standard` | 120 / 180 ms | Đổi trạng thái và mở panel. Dùng `ease-out`. |

- Menu chính dùng header chung cho ứng dụng và bản xem thử. Từ `48rem`, xếp thương hiệu, liên kết điều hướng ngang và khu vực tài khoản trong header. Dưới mốc này, thu gọn menu bằng nút có nhãn **Menu** và giữ form một cột, bảng cuộn trong vùng nội dung.
- Từ `48rem` đến dưới `75rem`, giữ khu vực làm việc rộng và mở bộ lọc khi cần. Từ `75rem`, danh sách có thể đặt bộ lọc bên trái và bảng bên phải. Form nhập có thể chia vùng dòng hàng với vùng thông tin phiếu. Cột bên trái thuộc màn danh sách khi cần bộ lọc.
- Padding vùng nội dung 16 px ở màn hẹp và 24 px khi đủ chỗ. Toolbar, bảng và tiêu đề cùng trục căn lề. Cho phép trường tên hàng xuống dòng và giữ thao tác chính truy cập được khi bảng cuộn.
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

## 5. Áp dụng và nghiệm thu

- Trong giai đoạn phục dựng từng màn, ưu tiên dựng và duyệt giao diện trên bản xem thử với dữ liệu mẫu. Các điều khiển mới chỉ cần thể hiện hình thức và trạng thái hiển thị. Logic nghiệp vụ, kết nối API và thao tác ghi dữ liệu thật thuộc lượt riêng khi được yêu cầu.
- Tài liệu này là nguồn chuẩn cho giá trị thiết kế. Khi bắt đầu triển khai, đặt custom properties dùng chung tại `apps/web/src/styles/tokens.css` và nạp một lần từ `apps/web/src/styles.css`. Component và Tailwind tham chiếu cùng token. Chuyển các giá trị trùng trong CSS cũ sang token khi sửa thành phần liên quan.
- Tái sử dụng token và biến thể có sẵn trước khi tạo mới. Khi đổi token dùng chung, cập nhật tài liệu và CSS cùng một thay đổi, ghi lý do và kiểm tra các màn đang dùng. Khi dùng Unslop, giữ chuẩn này trong lượt chỉnh UI.
- Dùng bản sáng làm chuẩn nghiệm thu. Kiểm tra tại 390, 768 và 1440 CSS px. Kiểm tra thao tác bằng bàn phím, focus, nội dung dài, cuộn bảng, form nhiều dòng và các trạng thái đang tải, rỗng, lỗi. Kiểm tra thêm phía dưới mốc responsive nếu thay đổi bố cục ở mốc đó.
- Mục tiêu tương phản tối thiểu 4,5:1 cho chữ thông thường, 3:1 cho chữ lớn và chỉ dấu nhận diện control. Cặp chữ/nền chính đạt 8,47:1 cho nút chính, 5,95:1 cho Phiếu tạm và 6,95:1 cho Đã nhập hàng. Kiểm tra tương phản trên component thực tế khi triển khai.
