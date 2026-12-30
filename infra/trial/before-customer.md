# Trước khi đưa bản thử cho khách

Bản thử độc lập, dữ liệu tổng hợp, không nhận đơn thật. Chưa phải môi trường triển khai chính thức hoặc nghiệm thu. Chỉ chủ dự án hoặc người được giao quản trị hạ tầng mới dựng, đặt lại, tắt hệ thống.

## Checklist cấp bản thử

- [ ] Chốt phiên bản Git và thời gian thử, người phụ trách hỗ trợ, người có quyền kết thúc. Dựng trên máy tách biệt theo [README](README.md); kiểm đĩa, RAM, mạng và Docker Compose trước khi chạy.
- [ ] Tạo lại **tất cả** mật khẩu/khóa mẫu: PostgreSQL, Keycloak bootstrap, client OIDC và ba client bảo mật (nhân viên, xuất file, sự kiện), RustFS admin, RustFS app, ba tài khoản đăng nhập. Không dùng lại bí mật từ lần thử trước hoặc dev; giữ env ngoài repo/context build, quyền đọc chỉ cho người vận hành. Chuyển thông tin đăng nhập riêng cho đúng người, không ghi vào phiếu góp ý/PR/log.
- [ ] Nếu khách dùng tại máy thử, mặc định chỉ loopback. Nếu dùng máy chủ từ xa, cần chủ dự án duyệt DNS và chứng chỉ. Chỉ mở cổng 443 cho ứng dụng; không publish API, DB, Keycloak hoặc kho object. Không mở trang quản trị Keycloak. HTTPS chứng chỉ công khai chưa kiểm chứng; xác minh chứng chỉ/host từ máy khách trước khi gửi đường dẫn.
- [ ] Nếu mở qua Tailscale Funnel, làm đủ mục "Cho khách vào từ xa" của [README](README.md), kiểm bằng 4G trước khi gửi link và tắt Funnel khi hết giờ thử.
- [ ] Đăng nhập ba tài khoản Admin, Staff quầy và Staff giao hàng. Xác nhận băng “Bản dùng thử, dữ liệu mẫu”, đúng menu/quyền, không mở Origin, không có thông tin khách thật hay tài khoản ngân hàng thật. Không bỏ xác minh chứng chỉ trên trình duyệt thông thường.
- [ ] Chạy 27 việc theo [kịch bản](../../docs/huong-dan/kich-ban-dung-thu.md); so sánh tồn với thẻ kho, công nợ và Sổ quỹ, ghi kết quả và phần vướng. In phiếu mẫu chỉ khi thiết bị thử được chủ dự án đồng ý; không gửi hồ sơ thật.
- [ ] Thông báo những tính năng chưa có trong bản thử (theo kịch bản). Góp ý không kèm mật khẩu, PII hay dữ liệu thật.

## Đặt lại, dừng và kết thúc

**Chỉ người vận hành được giao quyền Docker** chạy reset có bảo vệ dữ liệu, không phải tài khoản Staff/Admin trong ứng dụng. Hỏi người đang thử trước vì reset xóa toàn bộ chứng từ mẫu và góp ý chưa xuất; lưu phiếu góp ý không nhạy cảm nếu cần. Chạy đúng reset.ps1/reset.sh của README cho project `mya-store-trial`, có marker sample/empty và đúng năm volume; nếu bị từ chối thì dừng, không force-remove hoặc đụng volume khác. Sau reset dựng lại và cấp thông tin mẫu mới khi phù hợp.

Tạm dừng: dùng đúng Compose prefix của README và `stop`; dữ liệu mẫu còn nguyên. Kết thúc: ngừng chia sẻ đường dẫn, thu hồi thông tin đăng nhập/tắt ingress ứng dụng; khi được phép xóa dữ liệu mẫu, reset có kiểm tra, xác nhận không còn cổng nghe hoặc container/volume của project. Gỡ CA nội bộ khỏi profile thử. Không dừng dịch vụ khác trên host, không xóa dữ liệu thật, không deploy Origin.

## Các giới hạn xác minh

Thực nghiệm chặng 171 chỉ trên bản sample, Docker Linux engine cục bộ, không phải cam kết năng lực máy chủ bất kỳ. Xem số đo và cấu hình đề xuất ở bàn giao chặng 171. UAT khách, máy in thật, dữ liệu thực/chuyển dữ liệu, chứng chỉ công khai, backup/restore trên host đích và quyết định Go vẫn là bước riêng.
