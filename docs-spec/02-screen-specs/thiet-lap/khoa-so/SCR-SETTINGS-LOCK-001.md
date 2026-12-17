# Thiết lập → Khóa sổ — SCR-SETTINGS-LOCK-001

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

**Functional Baseline v1.0 giới hạn — nguyên văn đề xuất đã duyệt.**

Nguồn: cuộc trò chuyện Mya Cosmetics, ngày 05/12/2026. Chủ dự án xác nhận toàn bộ 70 đề xuất; các ảnh và chức năng còn thiếu giữ Pending. Nội dung bảng dưới đây được chép từ các đề xuất hiển thị trong hội thoại, giữ số thứ tự.

## 1. Nguồn tham chiếu và phạm vi

- [Bản phục hồi quan sát v1.2](../../../01-reference-analysis/thiet-lap/recovered-v1.2/khoa-so.md) (lưu lịch sử, không phải nguồn ưu tiên cho nội dung đã phục hồi).
- [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md).
- [Cross-module contracts v1.1](../../../08-system-review/System_Cross_Module_Contracts_v1.1.md).
- Chưa thiết kế kỹ thuật hoàn chỉnh, chưa kiểm thử ứng dụng, chưa triển khai.

## 2. Danh sách quyết định nguyên văn — CONFIRMED

### A. Phạm vi và giao diện

| Câu | Nội dung |
|---:|---|
| 01 | Giữ chức năng Khóa sổ trong nhóm Dữ liệu của trang Thiết lập. |
| 02 | Chỉ chủ shop được truy cập và thay đổi thiết lập khóa sổ. |
| 03 | Mặc định chức năng khóa sổ ở trạng thái tắt. |
| 04 | Áp dụng chung cho toàn bộ cửa hàng. |
| 05 | Không có thiết lập khóa sổ theo chi nhánh. |
| 06 | Khi bật, hiển thị trường ngày khóa sổ. |
| 07 | Ngày khóa sổ là thông tin bắt buộc. |
| 08 | Không được chọn ngày khóa sổ trong tương lai. |
| 09 | Hiển thị rõ phạm vi giao dịch bị khóa. |
| 10 | Có popup xác nhận trước khi lưu thiết lập. |

### B. Quy tắc thời gian

| Câu | Nội dung |
|---:|---|
| 11 | Khóa sổ dựa trên thời gian giao dịch, không phải thời gian tạo bản ghi. |
| 12 | Khóa tất cả giao dịch trước ngày khóa sổ, không bao gồm chính ngày khóa sổ. |
| 13 | Sử dụng múi giờ Việt Nam UTC+7. |
| 14 | Không cho phép tạo giao dịch mới có thời gian thuộc kỳ đã khóa. |
| 15 | Không cho phép chuyển giao dịch từ kỳ chưa khóa về kỳ đã khóa. |
| 16 | Không cho phép chuyển giao dịch từ kỳ đã khóa sang kỳ chưa khóa để né khóa sổ. |
| 17 | Được phép tăng ngày khóa sổ để mở rộng phạm vi khóa. |
| 18 | Khi giảm ngày khóa sổ, phải xác thực lại và nhập lý do. |
| 19 | Mỗi thời điểm chỉ có một ngày khóa sổ đang áp dụng. |
| 20 | Không tự động khóa sổ theo ngày, tháng hoặc năm. |

### C. Hành vi đối với giao dịch đã khóa

| Câu | Nội dung |
|---:|---|
| 21 | Vẫn được xem chi tiết giao dịch. |
| 22 | Vẫn được in chứng từ nếu có quyền. |
| 23 | Vẫn được xuất file nếu có quyền. |
| 24 | Không cho phép chỉnh sửa thông tin chứng từ. |
| 25 | Không cho phép sửa ghi chú trực tiếp trên chứng từ đã khóa. |
| 26 | Không cho phép hủy giao dịch đã khóa. |
| 27 | Không cho phép xóa giao dịch đã khóa. |
| 28 | Không cho phép thay đổi số lượng, đơn giá, giảm giá và giá trị giao dịch. |
| 29 | Không cho phép sửa phương thức thanh toán của khoản thanh toán đã khóa. |
| 30 | Không cho phép thay đổi khách hàng, nhà cung cấp hoặc nhân viên trên chứng từ đã khóa. |
| 31 | Được sao chép chứng từ nếu module nguồn hỗ trợ, nhưng chứng từ mới phải có ngày hợp lệ. |
| 32 | Các thao tác chỉ mang tính cá nhân như đánh dấu sao vẫn được sử dụng. |
| 33 | Hiển thị thông báo giải thích khi thao tác bị chặn bởi khóa sổ. |
| 34 | Chủ shop cũng không được bỏ qua khóa sổ trực tiếp khi chỉnh sửa giao dịch. |

### D. Liên kết với các module nghiệp vụ

| Câu | Nội dung |
|---:|---|
| 35 | Khóa sổ không làm thay đổi số lượng tồn kho hiện tại. |
| 36 | Khóa sổ không tự động tính lại giá vốn. |
| 37 | Khóa sổ không tạo thêm phiếu thu hoặc phiếu chi. |
| 38 | Khóa sổ không tự động tất toán công nợ. |
| 39 | Đặt hàng không bị khóa trực tiếp, phù hợp baseline Đặt hàng. |
| 40 | Không được tạo hóa đơn từ phiếu đặt hàng với ngày thuộc kỳ đã khóa. |
| 41 | Cho phép trả hàng từ hóa đơn đã khóa nếu phiếu trả hàng được lập trong kỳ chưa khóa và đáp ứng quy tắc trả hàng. |
| 42 | Phiếu trả hàng mới không được sửa ngược dữ liệu tài chính lịch sử của hóa đơn đã khóa. |
| 43 | Cho phép thanh toán công nợ phát sinh từ hóa đơn cũ nếu khoản thanh toán được ghi nhận trong kỳ chưa khóa. |
| 44 | Áp dụng tương tự với thanh toán công nợ nhà cung cấp. |
| 45 | Điều chỉnh công nợ phải tạo giao dịch điều chỉnh mới trong kỳ chưa khóa. |
| 46 | Phiếu kiểm kho nháp có ngày thuộc kỳ đã khóa phải được chuyển sang ngày hợp lệ theo quyền trước khi cân bằng kho; nếu không thì không được hoàn thành. |
| 47 | Không cho phép sửa hoặc hủy phiếu kiểm kho đã cân bằng thuộc kỳ đã khóa. |
| 48 | Vận đơn vẫn được cập nhật trạng thái giao hàng nếu không ghi đè dữ liệu tài chính, tồn kho đã khóa. |
| 49 | Khi đơn chuyển hoàn cần hoàn kho hoặc hoàn tiền, ghi nhận giao dịch tương ứng trong kỳ chưa khóa, theo baseline Vận đơn và Trả hàng. |
| 50 | Không cho phép thao tác hàng loạt làm thay đổi giao dịch đã khóa. |
| 51 | Không được dùng Import file để vượt qua khóa sổ. |
| 52 | Báo cáo vẫn sử dụng nguồn dữ liệu nghiệp vụ đã được thống nhất tại các module trước. |

### E. Tắt khóa sổ và bảo mật

| Câu | Nội dung |
|---:|---|
| 53 | Chỉ chủ shop được tắt khóa sổ. |
| 54 | Hiển thị popup cảnh báo trước khi tắt. |
| 55 | Bắt buộc nhập lý do khi tắt khóa sổ. |
| 56 | Yêu cầu xác thực lại mật khẩu và 2FA nếu chính sách áp dụng trước khi tắt hoặc thu hẹp phạm vi khóa sổ. |
| 57 | Tắt khóa sổ không tự động chỉnh sửa hay xóa dữ liệu. |
| 58 | Tắt khóa sổ không đồng nghĩa với cấp thêm quyền cho nhân viên. |
| 59 | Lưu lịch sử bật, tắt và thay đổi ngày khóa sổ. |
| 60 | Lịch sử lưu người thực hiện, thời gian, giá trị trước/sau và lý do thay đổi. |
| 61 | Không cho phép sửa hoặc xóa lịch sử khóa sổ thông qua giao diện nghiệp vụ. |
| 62 | Liên kết với module Lịch sử thao tác. |

### F. Yêu cầu kỹ thuật và trạng thái hệ thống

| Câu | Nội dung |
|---:|---|
| 63 | Kiểm tra khóa sổ tại Backend, không chỉ vô hiệu hóa nút ở Frontend. |
| 64 | Kiểm tra khóa sổ đối với mọi API tạo, sửa, hủy và xóa giao dịch liên quan. |
| 65 | Kiểm tra lại trạng thái khóa sổ ngay khi lưu giao dịch, kể cả khi form đã được mở từ trước. |
| 66 | Nếu một nghiệp vụ liên quan nhiều chứng từ, phải kiểm tra toàn bộ trước khi ghi dữ liệu; nếu có xung đột khóa sổ thì không ghi một phần. |
| 67 | Khi lưu thiết lập thất bại, giữ nguyên cấu hình cũ. |
| 68 | Chống gửi trùng yêu cầu thay đổi thiết lập. |
| 69 | Khóa sổ không thay thế các quy tắc phân quyền và giới hạn thay đổi thời gian giao dịch đã chốt tại Thiết lập Đơn hàng. |
| 70 | Không triển khai mở khóa từng giao dịch, từng nhân viên hoặc từng module trong phiên bản đầu tiên. |

## 3. Pending

| Mã | Nội dung | Trạng thái |
|---|---|---|
| P01 | Giao diện sau khi bật khóa sổ | Pending |
| P02 | Bộ chọn ngày khóa sổ | Pending |
| P03 | Popup xác nhận bật khóa sổ | Pending |
| P04 | Popup xác nhận tắt khóa sổ | Pending |
| P05 | Giao diện thay đổi ngày khóa sổ | Pending |
| P06 | Thông báo khi chỉnh sửa giao dịch đã khóa | Pending |
| P07 | Hành vi thực tế đối với các chứng từ liên kết | Pending |

Ví dụ theo quyết định 12: ngày khóa 01/12/2026 thì khóa 30/11 trở về trước; chính ngày 01/12 chưa khóa. Câu 46 áp dụng phiếu kiểm kho nháp; đối chiếu ranh giới với câu 16 trong bước rà soát sau, không tự sửa quyết định.

## 4. Giới hạn bản cập nhật

Chỉ phục hồi nội dung đã xác nhận. Chưa thực hiện bước đối chiếu toàn bộ mâu thuẫn, chuẩn hóa danh mục AC/TC hay đóng dependency.
