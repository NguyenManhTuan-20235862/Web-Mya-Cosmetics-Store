# Chặng 132 · API-05 và quyền báo cáo

Áp dụng [ARC-06](stage-131-report-foundation.md). Nền chỉ có `ENGINE_SAMPLE`, dữ liệu giả lập có nhãn thử, Admin và DB thử loopback. Không có API Cuối ngày thật trước chặng 136–138. Đưa từng route vào OpenAPI khi route có implementation.

| Hợp đồng | Quy tắc |
| --- | --- |
| POST /api/v1/reports/snapshots | Origin + session. Kỳ tối đa 31 ngày bao gồm ngày cuối, giờ VN. Lọc giờ một ngày, cả fromTime và untilTime chính xác đến phút, biên cuối loại trừ; cuối ngày dùng 24:00. Field dư/mode chưa bật/biên sai trả 422. |
| GET /api/v1/reports/snapshots/{id} | Chủ snapshot và quyền hiện tại. Page size 20; tìm chỉ trong projection đã có, không đổi tổng/series toàn tập. 404 với ID không thuộc mình hoặc không tồn tại; 410 với snapshot đã biết hết hạn/mất quyền truy cập bản cũ. Không tự thay bằng dữ liệu mới; yêu cầu Refresh. |
| Snapshot | asOf, coverage, tổng, series và cột được phép. TTL 10 phút, mỗi tài khoản chỉ giữ bản mới nhất, tối đa 8 MiB/bản và có quota tiến trình. Chỉ publish bản hợp lệ hoàn chỉnh. Bộ nhớ chỉ chạy thử một tiến trình, không lưu thành hồ sơ nghiệp vụ. |
| POST /api/v1/reports/snapshots/{id}/export | XLSX, CSV, PDF hoặc PDF inline để in. Cùng phạm vi quyền và snapshot; không lọc theo chữ tìm hoặc trang hiện tại. Tối đa 50.000 dòng và giới hạn PDF thấp hơn; không cắt âm thầm. Kiểm lại quyền trước gửi file, audit metadata. |

**SEC-04 khi có adapter thật:** tách quyền xem Cuối ngày, lọc mặc định theo creator và cấp xem tất cả riêng; quyền cột tiền/thu chi/công nợ riêng; xuất/in là thao tác riêng. Giá vốn, lợi nhuận và các báo cáo Bán hàng/Hàng hóa riêng chỉ Admin theo ADR 0017. Không tự cấp Staff và không coi cột ẩn là đủ nếu tổng hoặc biểu đồ vẫn suy ra được. Chặng này thực thi Admin-only của mẫu thử; không thay RBAC sản xuất và không đóng SEC-04.
