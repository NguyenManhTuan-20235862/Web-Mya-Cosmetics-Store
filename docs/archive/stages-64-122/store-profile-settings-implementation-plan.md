# Thiết lập Thông tin cửa hàng · Chặng 70–73

**Chủ shop đã nghiệm thu chặng 70–73 ngày 18/12/2026.** [PR #13](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/13) đã merge vào `main` tại `30efd5a`. Chưa deploy. [Đặc tả 64 quyết định](../../../docs-spec/02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) đọc theo [ADR 0004](../../adr/0004-rbac-admin-staff.md), [ADR 0012](../../adr/0012-export-and-print.md) và [ADR 0015](../../adr/0015-settings-pending-disposition.md).

## Hiện trạng lúc rà soát chặng 70 (main 94964cb)

- Chưa có bảng hồ sơ hay API quản trị tương ứng. Tái sử dụng session/Admin, khung Thiết lập và `audit_logs`; không thêm phiên đăng nhập, quyền Staff hoặc audit store riêng. `APP_ORIGIN` là nguồn chỉ đọc của địa chỉ truy cập, không nhận từ host header hoặc form.
- Chưa thấy danh mục tỉnh/phường dùng chung trên đường chạy thật. Có danh sách khu vực trong giao diện Khách hàng xem thử, không dùng làm dữ liệu chuẩn. Chặng 71 cần nguồn địa giới chính thức có mã, quan hệ cha–con và phiên bản cố định cùng nguồn/mốc hiệu lực. Giao diện Khách hàng, NCC, Vận đơn dùng cùng hợp đồng khi nối nghiệp vụ; không ép đổi địa chỉ cũ hay mở bộ chọn dùng dữ liệu giả.
- Phiếu nhập: hai luồng chốt (`receipts.ts`, `receipt-workspace-post.ts`) đã lưu `documents.snapshot` bằng `receipt-v1`. PDF worker chỉ đọc snapshot; tên `Mya Cosmetics Store` đang ghi cố định trong renderer. Không đưa truy vấn hồ sơ hiện hành vào worker.
- Trả hàng nhập đang in qua HTML trình duyệt, chưa có worker PDF theo ADR 0012. Cần lưu nhận diện khi hoàn thành và phục vụ qua quyền chứng từ hiện có; bản in chuẩn A4 từ PDF worker là đầu việc Chặng 72, không coi HTML hiện tại là đã đáp ứng ADR. Không gán bừa hồ sơ cho các chứng từ đã chốt. Hóa đơn bán, trả hàng bán, Sổ quỹ, báo cáo và vận đơn chỉ nối nơi có đường chạy thật phù hợp; còn lại ghi phụ thuộc riêng, không mở preview thành nghiệp vụ thật và không coi DB-12, API-03 hay TEST-10 toàn dự án đã xong.

## Mô hình dữ liệu · DB-12 (phần hồ sơ)

- Migration cộng thêm: `store_profile` singleton, khóa ID cố định có ràng buộc DB, tạo đúng một hàng mặc định `Mya Cosmetics`; quốc gia cố định VN, version bắt đầu 1. Các trường: `name`, `phone`, `addressLine`, `provinceCode`, `wardCode`, `logoAssetId`, `version`, `updatedAt` (cột SQL snake_case). Tuỳ chọn để null; mã địa giới chỉ đến danh mục dùng chung. Không có API tạo/xóa hàng.
- Chuẩn hóa trim và null, kiểm tên 150/địa chỉ 500 ký tự, số liên hệ hợp lệ 0/+84, phường thuộc tỉnh. Phiên bản cũ bị từ chối, không tự ghi đè hay tự trộn nháp. Khóa hàng và kiểm phiên bản trong transaction; chỉ khi giá trị chuẩn hóa thay đổi mới tăng version, cập nhật và ghi audit trước/sau, actor, timestamp. Không log ảnh, đường dẫn có chữ ký hoặc dữ liệu liên hệ trong log vận hành.
- Logo là tài sản bất biến với ID riêng và key nội bộ, không ghi đè object. Upload và kiểm byte/dung lượng/ảnh thực ở server trước khi đổi tham chiếu DB; nếu lỗi mạng, xung đột hay rollback, logo cũ vẫn dùng được. Chỉ cho đọc qua endpoint được phân quyền, không URL bucket công khai. Hàng hồ sơ chỉ bỏ liên kết khi xóa logo; giữ tài sản mà chứng từ còn tham chiếu (có FK hoặc sổ tham chiếu kiểm được, không chỉ dựa vào tìm JSON). Nếu dọn tệp bỏ dở, chỉ dọn key thuộc lần upload và chắc chắn không có tham chiếu. Không thêm job xóa lịch sử trong đợt này.

## Thiết kế ban đầu chặng 70 · BE-32 / API-03

Hợp đồng đã triển khai ở [OpenAPI](../../openapi.yaml). Bảng dưới ghi thiết kế lúc rà soát. Quyền của API quản trị: Admin cho cả đọc/ghi, session bắt buộc, kiểm Origin cho lệnh ghi. Trả lỗi theo `application/problem+json`.

| Chặng | API dự kiến | Request / response |
| --- | --- | --- |
| 71 | GET /api/v1/settings/store-profile | 200: hồ sơ hiện hành; gồm `name, phone, addressLine, provinceCode, wardCode, countryCode, accessUrl, logo, version, updatedAt`. `countryCode` luôn VN; `accessUrl` từ cấu hình; `logo` null hoặc metadata đọc được qua ứng dụng. Không trả bucket/key/credential. |
| 71 | PATCH /api/v1/settings/store-profile | JSON `expectedVersion` và ít nhất một trường text/địa chỉ sửa được. Trường bỏ qua giữ nguyên; null chỉ xóa trường tùy chọn. Khi đổi tỉnh, bỏ phường cũ nếu không hợp lệ; nếu gửi rõ phường không thuộc tỉnh, 422. Trả 200 với bản mới hoặc bản cũ nếu không đổi. Không nhận quốc gia, URL hoặc logo qua PATCH. |
| 71 | GET /api/v1/settings/store-profile/administrative-areas | Danh mục dùng chung ở backend, cùng nguồn/phiên bản. Không có `provinceCode`: danh sách tỉnh/thành; có mã tỉnh: phường/xã trực thuộc. Trả `catalogVersion` và `items: [{code,name}]`, bộ chọn tìm theo cả có dấu/không dấu. Endpoint dùng chung của nghiệp vụ khác cần xác định quyền riêng khi nối, không dùng lại endpoint quản trị cho Staff. |
| 72 | PUT /api/v1/settings/store-profile/logo?expectedVersion=N | Raw binary với Content-Type JPG/PNG/WebP đã chuẩn hóa (JPG/JPEG là image/jpeg). Kiểm kích thước trước và sau đọc, loại ảnh thực và giới hạn giải mã; trả 200 cùng hồ sơ. Cấu hình giới hạn body riêng cho route, không nới API khác. |
| 72 | DELETE /api/v1/settings/store-profile/logo?expectedVersion=N | Bỏ liên kết logo hiện hành, trả 200 cùng hồ sơ. Không xóa object lịch sử. Nếu logo đã null và đúng version thì không audit. |
| 72 | GET /api/v1/settings/store-profile/logo | Admin xem logo hiện hành với MIME chuẩn, `nosniff`, không cache dùng chung; 404 nếu không có. Staff chỉ nhận logo qua chứng từ được phép mở, không qua URL hồ sơ hay URL object. |

Lỗi tối thiểu: 401 chưa đăng nhập, 403 sai quyền/Origin, 409 `STORE_PROFILE_VERSION_CONFLICT`, 413 vượt ngưỡng, 415 định dạng không hỗ trợ, 422 trường/ảnh không hợp lệ, 503 khi lưu trữ không sẵn sàng. UI giữ nháp lúc lỗi; khi 409 cho tải lại bản mới có chủ ý, không tự ghi đè. Bố cục popup có xác nhận bỏ nháp, khóa nút lưu trong lúc gửi và xử lý bàn phím/focus.

## Chốt quy tắc snapshot · Chặng 72

1. Chốt nhận diện trong **cùng transaction hoàn thành chứng từ** (cả hai luồng phiếu nhập và luồng hoàn thành trả hàng nhập): tên, điện thoại, chuỗi địa chỉ đã phân giải từ tên địa giới thời điểm đó, ID tài sản logo bất biến hoặc null. Không lưu URL tạm, không lưu chỉ mã địa giới rồi tra lại khi in. Nhận diện của phiếu trả là tại lúc chốt phiếu trả, không lấy từ hồ sơ đang mở lúc in hay tự chép từ phiếu nhập gốc.
2. Phiếu nhập giữ tương thích `receipt-v1`: mở rộng tùy chọn snapshot nhận diện, tương thích với truy vấn nguồn trả hàng đang lọc `templateVersion = receipt-v1`. Renderer phân biệt **có snapshot, logo null** với **chứng từ legacy không có snapshot nhận diện**. Phiếu nhập cũ giữ đúng header cũ `Mya Cosmetics Store`, không tự thêm địa chỉ/số/logo. Phiếu trả cũ giữ nội dung nhận diện cũ, không mượn cấu hình mới. Không backfill dữ liệu đoán; PDF READY đã lưu không tạo lại do sửa hồ sơ. Phiếu cũ còn trong hàng đợi cũng dùng quy tắc legacy.
3. Worker đọc metadata và object logo đã ghim theo chứng từ, kiểm byte/MIME/giới hạn và nhúng ảnh từ nguồn đã xác thực, không tải URL bên ngoài. Nếu asset snapshot bị thiếu, báo lỗi và retry, không thay bằng logo hôm nay. Logo góc trên trái, giữ tỷ lệ; tối đa 20 mm A4, 12 mm K80 khi luồng K80 được nối.
4. Rollout an toàn: migration cộng thêm, triển khai reader/worker tương thích dữ liệu cũ trước hoặc đồng thời với writer, không cho bản writer cũ chạy sau khi đã bật snapshot mới. Khi cần rollback, giữ cột và tài sản lịch sử để chứng từ mới đã chốt vẫn in đúng. Không sửa giao dịch, dữ liệu vận đơn hay Origin.

## Checklist 64 quyết định

Chặng bên dưới là nơi thực hiện; tất cả tiêu chí vẫn cần kiểm cục bộ trong Chặng 73 (không phải 64 ca đã chạy).

| Câu | Chặng | Tiêu chí |
| --- | --- | --- |
| 01 | 71 | Chỉ Admin mở và chỉnh trang; Staff bị chặn cả URL và API. |
| 02 | 71 | Chỉ một hồ sơ được bảo đảm ở DB. |
| 03 | 71 | Không có thao tác thêm/xóa cửa hàng. |
| 04 | 71 | Không có trường Hạn sử dụng. |
| 05 | 71 | Địa chỉ truy cập đọc từ APP_ORIGIN, không chỉnh qua form. |
| 06 | 71 | Quốc gia cố định Việt Nam (VN). |
| 07 | 71 | Tên khởi tạo Mya Cosmetics. |
| 08 | 71 | Tổng quan và popup dùng khung Thiết lập Mya. |
| 09 | 71 | Tên cửa hàng bắt buộc. |
| 10 | 71 | Tên tối đa 150 ký tự. |
| 11 | 71 | Trim tên ở hai đầu trước đối chiếu và ghi. |
| 12 | 71 | Từ chối tên chỉ gồm khoảng trắng. |
| 13 | 71 | Điện thoại là trường tùy chọn, rỗng là null. |
| 14 | 71 | Chấp nhận số Việt Nam hợp lệ với đầu 0 hoặc +84. |
| 15 | 71 | Không có luồng OTP khi đổi số liên hệ. |
| 16 | 71 | Số liên hệ không đổi số đăng nhập. |
| 17 | 71 | Đổi tên không đổi tài khoản, tên miền hoặc URL. |
| 18 | 71 | Giá trị thiếu hiển thị Chưa có. |
| 19 | 72 | Chỉ gắn một logo hiện hành. |
| 20 | 72 | Tệp tối đa 2 MiB (2.097.152 byte). |
| 21 | 72 | Chấp nhận JPG/JPEG, PNG và WebP. |
| 22 | 72 | Kiểm FE và BE; backend không tin tên tệp hay MIME do trình duyệt gửi. |
| 23 | 72 | Xem trước trước khi xác nhận. |
| 24 | 72 | Giữ tỷ lệ hiển thị. |
| 25 | 72 | Có thể thay logo hiện tại. |
| 26 | 72 | Bỏ logo hiện hành, trở về nhận diện mặc định. |
| 27 | 72 | Lỗi upload/thay thế không làm mất logo hiện tại. |
| 28 | 72 | Ảnh mặc định dùng nhận diện Mya, không dùng KiotViet. |
| 29 | 71 | Có địa chỉ chi tiết. |
| 30 | 71 | Địa chỉ chi tiết tối đa 500 ký tự. |
| 31 | 71 | Chọn tỉnh/thành từ danh mục địa giới dùng chung. |
| 32 | 71 | Chọn phường/xã từ danh mục địa giới dùng chung. |
| 33 | 71 | Phường/xã lọc theo tỉnh/thành đã chọn; backend kiểm cùng quan hệ. |
| 34 | 71 | Tìm tên có dấu hoặc không dấu. |
| 35 | 71 | Đổi tỉnh xóa phường/xã không còn hợp lệ. |
| 36 | 71 | Một danh mục dùng chung cho Cửa hàng, Khách hàng, NCC và Vận đơn; chưa coi bản xem thử là dữ liệu thật. |
| 37 | 71 | Hồ sơ được phép thiếu địa chỉ; nghiệp vụ giao hàng kiểm riêng. |
| 38 | 71 | Không thêm bản đồ, GPS hay tự dò vị trí. |
| 39 | 71 | Chỉnh sửa mở popup. |
| 40 | 71 | Nạp giá trị hiện tại và phiên bản đã đọc. |
| 41 | 71 | Chỉ bật Lưu khi hợp lệ và có thay đổi. |
| 42 | 71 | Bỏ qua không ghi. |
| 43 | 71 | Có xác nhận nếu đóng khi còn thay đổi chưa lưu. |
| 44 | 71 | Lưu thành công cập nhật UI rồi đóng popup. |
| 45 | 71 | Lỗi giữ nguyên nháp, kể cả xung đột phiên bản. |
| 46 | 71 | Chặn gửi Lưu lặp trong lúc đang xử lý. |
| 47 | 71/72 | Hồ sơ là nguồn tập trung; module không lưu thêm bản cấu hình độc lập. |
| 48 | 72 | Mẫu in nhận logo từ snapshot của chứng từ, không hỏi hồ sơ mới khi in lại. |
| 49 | 72 | Hóa đơn bán nhận tên từ adapter chung khi luồng in thật được nối; không sửa dữ liệu preview. |
| 50 | 72 | Phiếu nhập và trả hàng nhập dùng tên, địa chỉ, điện thoại tại thời điểm chốt; trả hàng bán chỉ nối khi luồng in thật sẵn sàng. |
| 51 | 72 | Phiếu thu/chi dùng metadata snapshot khi có luồng in thật, không nối preview. |
| 52 | 72 | Báo cáo thật dùng tên hiện hành cho tiêu đề lúc tạo; bản xem thử không tính là tích hợp. |
| 53 | 72 | Vận đơn mới có thể lấy người gửi từ hồ sơ khi luồng thật được triển khai. |
| 54 | 72 | Không đổi dữ liệu người gửi vận đơn đã có. |
| 55 | 73 | Hồi quy số dư, giá vốn, công nợ, doanh thu và thông tin chứng từ không đổi sau chỉnh hồ sơ. |
| 56 | 73 | Không đẩy hồ sơ/logo sang Origin, không gửi sự kiện đồng bộ. |
| 57 | 71 | Backend kiểm vai trò Admin ở mọi endpoint quản trị. |
| 58 | 71 | Staff chỉ dùng nhận diện trong nghiệp vụ có quyền; không mở endpoint quản trị cho Staff. |
| 59 | 71 | Mỗi cập nhật có audit cùng transaction. |
| 60 | 71 | Audit có giá trị trước/sau theo các trường thay đổi. |
| 61 | 71 | Audit lưu người thực hiện và thời điểm. |
| 62 | 72 | Audit upload, thay và gỡ logo; dùng ID nội bộ thay cho ảnh/URL có quyền truy cập. |
| 63 | 71 | Sau chuẩn hóa, không đổi dữ liệu thì không tăng version và không audit. |
| 64 | 71 | Hai phiên cùng sửa: kiểm expectedVersion, báo 409 và không ghi đè. |

## Các cổng hoàn thành

- [x] **70:** đối chiếu đủ 64 câu, đối chiếu PENDING-01/02 tự thiết kế, PENDING-03 theo kích thước ADR, PENDING-04 dùng snapshot. Ghi thiết kế dữ liệu/API và đường in legacy.
- [x] **71:** migration, danh mục dùng chung có nguồn thật, hồ sơ/API/UI và audit; kiểm quyền, validator, no-op và hai phiên cạnh tranh.
- [x] **72:** logo thực qua S3, giữ asset lịch sử; nối hồ sơ lúc chốt phiếu, worker mẫu A4 và quyền tài liệu. Phạm vi thực tế và bằng chứng ở [biên bản Chặng 72](stage-72-store-branding-verification.md).
- [x] **73 · nghiệm thu kỹ thuật cục bộ:** PostgreSQL, bản in legacy và A/B, lưu trữ thử, phân quyền, xung đột và đối chiếu kho/tiền. Xem [biên bản nghiệm thu](stage-73-store-profile-acceptance.md).
- [x] **Nghiệm thu 70–73.** BE-32 và FE-29 đã nghiệm thu trong phạm vi hồ sơ, logo và PDF A4 nhập, trả hàng nhập. CI, MinIO và Chromium trong hai ảnh Docker đã đạt.
- DB-12, API-03 và TEST-10 còn các phần khác. K80, các luồng chưa nối và đồng bộ Origin nằm ngoài đợt nghiệm thu này.
