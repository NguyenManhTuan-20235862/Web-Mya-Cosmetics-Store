# Truy vết quyết định Thiết lập v1.8

Chỉ mục theo nguồn hiện có, không phải quyết định mới. 955/955 đã duyệt và có văn bản chi tiết. 765/765 quyết định phục hồi của 11 trang có nội dung từng câu; Hàng hóa 105 và Mẫu in 85 có đặc tả nguồn hiện có. Không khẳng định đối chiếu nguyên văn độc lập với chat cho các tài liệu không có TXT gốc.

| Trang | Đã duyệt | Nguồn hiện hành | Mức nguồn |
| --- | ---: | --- | --- |
| Mua hàng | 35 | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | EXACT |
| Đơn hàng | 85 | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | EXACT |
| Khách hàng | 66 | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | EXACT |
| Sổ quỹ | 68 | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | EXACT |
| Giao hàng | 52 | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | EXACT |
| Thông tin cửa hàng | 64 | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | EXACT |
| Quản lý tiền tệ | 60 | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | EXACT (TXT) |
| Quản lý người dùng | 90 | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | EXACT (TXT) |
| Bảo mật | 70 | [02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md](../../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) | EXACT |
| Khóa sổ | 70 | [02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md](../../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) | EXACT |
| Lịch sử thao tác | 105 | [02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md](../../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) | EXACT |
| Hàng hóa | 105 | [02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md](../../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) | EXACT |
| Mẫu in | 85 | [02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md](../../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | EXACT |

## Truy vết theo số câu có văn bản

Mã `IDX-*` là mã chỉ mục, không cấp mã BR/FT mới. Cột AC/TC là phạm vi nhóm kiểm thử; không khẳng định mỗi câu đã có ca kiểm thử chi tiết.

### Bảo mật — EXACT

Nguồn: [02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md](../../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md). Số dòng tính theo bản nguồn giữ nguyên trong ZIP.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
| --- | ---: | --- | --- |
| IDX-SEC-001 | 20 | Giữ bố cục trang Bảo mật như ảnh tham chiếu. | SYNC-SEC-01 |
| IDX-SEC-002 | 21 | Chỉ Admin được truy cập trang Thiết lập Bảo mật. | SYNC-SEC-01 |
| IDX-SEC-003 | 22 | Staff không được tự thay đổi chính sách bảo mật toàn hệ thống. | SYNC-SEC-01 |
| IDX-SEC-004 | 23 | Giữ chức năng tìm kiếm thiết lập chung. | SYNC-SEC-01 |
| IDX-SEC-005 | 24 | Hiển thị trạng thái bật/tắt của từng thiết lập. | SYNC-SEC-01 |
| IDX-SEC-006 | 25 | Thay đổi thiết lập phải được Backend xác nhận mới cập nhật giao diện. | SYNC-SEC-01 |
| IDX-SEC-007 | 26 | Khi thay đổi chính sách bảo mật phải xác thực lại tài khoản Admin. | SYNC-SEC-01 |
| IDX-SEC-008 | 27 | Nếu lưu thất bại, khôi phục trạng thái công tắc trước đó. | SYNC-SEC-01 |
| IDX-SEC-009 | 33 | Giữ chức năng xác thực khi xuất file. | SYNC-SEC-02 |
| IDX-SEC-010 | 34 | Mặc định bật để bảo vệ dữ liệu cửa hàng. | SYNC-SEC-02 |
| IDX-SEC-011 | 35 | Áp dụng cho cả Admin và Staff. | SYNC-SEC-02 |
| IDX-SEC-012 | 36 | Áp dụng khi xuất danh sách Hàng hóa. | SYNC-SEC-02 |
| IDX-SEC-013 | 37 | Áp dụng khi xuất danh sách Khách hàng. | SYNC-SEC-02 |
| IDX-SEC-014 | 38 | Áp dụng khi xuất Hóa đơn, Đặt hàng và Trả hàng. | SYNC-SEC-02 |
| IDX-SEC-015 | 39 | Áp dụng khi xuất Nhà cung cấp, Nhập hàng và Trả hàng nhập. | SYNC-SEC-02 |
| IDX-SEC-016 | 40 | Áp dụng khi xuất Kiểm kho và Thiết lập giá nếu có chức năng xuất file. | SYNC-SEC-02 |
| IDX-SEC-017 | 41 | Áp dụng khi xuất Vận đơn và Quản lý giao hàng. | SYNC-SEC-02 |
| IDX-SEC-018 | 42 | Áp dụng khi xuất dữ liệu Sổ quỹ và Công nợ. | SYNC-SEC-02 |
| IDX-SEC-019 | 43 | Áp dụng cho cả 7 loại Báo cáo đã nằm trong phạm vi dự án. | SYNC-SEC-02 |
| IDX-SEC-020 | 44 | Áp dụng cho mọi định dạng xuất dữ liệu được hỗ trợ. | SYNC-SEC-02 |
| IDX-SEC-021 | 45 | Áp dụng cho cả xuất toàn bộ và xuất các bản ghi được chọn. | SYNC-SEC-02 |
| IDX-SEC-022 | 46 | Yêu cầu nhập mật khẩu của chính tài khoản đang đăng nhập. | SYNC-SEC-02 |
| IDX-SEC-023 | 47 | Không yêu cầu Staff nhập mật khẩu của chủ shop. | SYNC-SEC-02 |
| IDX-SEC-024 | 48 | Nhập sai mật khẩu thì không được xuất file. | SYNC-SEC-02 |
| IDX-SEC-025 | 49 | Đề xuất giới hạn 5 lần xác thực sai, khóa xác thực xuất file trong 15 phút và áp dụng giới hạn chống dò mật khẩu. | SYNC-SEC-02 |
| IDX-SEC-026 | 50 | Mỗi yêu cầu xuất file phải xác thực riêng. | SYNC-SEC-02 |
| IDX-SEC-027 | 51 | Không áp dụng cho thao tác in chứng từ thông thường đã được cấp quyền. | SYNC-SEC-02 |
| IDX-SEC-028 | 52 | Xác thực mật khẩu không thay thế quyền xuất file. | SYNC-SEC-02 |
| IDX-SEC-029 | 53 | Backend phải kiểm tra cả quyền và kết quả xác thực trước khi tạo hoặc cung cấp file. | SYNC-SEC-02 |
| IDX-SEC-030 | 54 | Khi tắt thiết lập, người dùng vẫn phải có quyền xuất file tương ứng. | SYNC-SEC-02 |
| IDX-SEC-031 | 60 | Giữ chức năng xác thực hai lớp. | SYNC-SEC-03 |
| IDX-SEC-032 | 61 | Admin được thiết lập chính sách bắt buộc 2FA cho Staff. | SYNC-SEC-03 |
| IDX-SEC-033 | 62 | Tài khoản chủ shop bắt buộc thiết lập 2FA. | SYNC-SEC-03 |
| IDX-SEC-034 | 63 | Đề xuất mặc định bật yêu cầu 2FA cho Staff khi đưa hệ thống vào sử dụng. | SYNC-SEC-03 |
| IDX-SEC-035 | 64 | Sử dụng TOTP thay cho OTP qua SMS. | SYNC-SEC-03 |
| IDX-SEC-036 | 65 | Hỗ trợ các ứng dụng Authenticator tương thích TOTP. | SYNC-SEC-03 |
| IDX-SEC-037 | 66 | Mỗi tài khoản có một khóa bí mật xác thực riêng. | SYNC-SEC-03 |
| IDX-SEC-038 | 67 | Hỗ trợ quét mã QR để đăng ký ứng dụng xác thực. | SYNC-SEC-03 |
| IDX-SEC-039 | 68 | Hỗ trợ nhập khóa thiết lập thủ công nếu không quét được QR. | SYNC-SEC-03 |
| IDX-SEC-040 | 69 | Phải nhập đúng mã xác thực để hoàn tất đăng ký 2FA. | SYNC-SEC-03 |
| IDX-SEC-041 | 70 | Mã xác thực gồm 6 chữ số, thay đổi sau mỗi 30 giây. | SYNC-SEC-03 |
| IDX-SEC-042 | 71 | Không cho phép sử dụng lại mã đã xác thực thành công. | SYNC-SEC-03 |
| IDX-SEC-043 | 72 | Kiểm tra mật khẩu trước khi chuyển sang bước nhập mã 2FA. | SYNC-SEC-03 |
| IDX-SEC-044 | 73 | Nếu Staff chưa thiết lập 2FA khi chính sách bắt buộc được bật, yêu cầu thiết lập trước khi truy cập nghiệp vụ. | SYNC-SEC-03 |
| IDX-SEC-045 | 74 | Giới hạn số lần nhập sai mã xác thực và chống thử mã liên tục. | SYNC-SEC-03 |
| IDX-SEC-046 | 75 | Không sử dụng câu hỏi bảo mật để thay thế yếu tố xác thực thứ hai. | SYNC-SEC-03 |
| IDX-SEC-047 | 76 | Cung cấp mã khôi phục dùng một lần khi thiết lập 2FA. | SYNC-SEC-03 |
| IDX-SEC-048 | 77 | Mã khôi phục phải được lưu dưới dạng băm và không hiển thị lại sau khi cấp. | SYNC-SEC-03 |
| IDX-SEC-049 | 78 | Khi tạo bộ mã khôi phục mới, bộ mã cũ mất hiệu lực. | SYNC-SEC-03 |
| IDX-SEC-050 | 79 | Việc đổi phương thức xác thực phải xác thực lại bằng mật khẩu và yếu tố thứ hai hiện tại hoặc qua quy trình khôi phục an toàn. | SYNC-SEC-03 |
| IDX-SEC-051 | 85 | Cho phép Staff ghi nhớ thiết bị sau khi xác thực 2FA thành công. | SYNC-SEC-04 |
| IDX-SEC-052 | 86 | Thiết bị tin cậy có thời hạn tối đa 30 ngày. | SYNC-SEC-04 |
| IDX-SEC-053 | 87 | Không tự động đánh dấu thiết bị là tin cậy. | SYNC-SEC-04 |
| IDX-SEC-054 | 88 | Đăng nhập trên trình duyệt hoặc thiết bị mới phải xác thực lại 2FA. | SYNC-SEC-04 |
| IDX-SEC-055 | 89 | Không chỉ dựa vào địa chỉ IP để nhận diện thiết bị tin cậy. | SYNC-SEC-04 |
| IDX-SEC-056 | 90 | Sử dụng token thiết bị tin cậy có thời hạn và có thể thu hồi. | SYNC-SEC-04 |
| IDX-SEC-057 | 91 | Đổi mật khẩu hoặc đặt lại 2FA sẽ thu hồi các phiên và thiết bị tin cậy trước đó. | SYNC-SEC-04 |
| IDX-SEC-058 | 92 | Ngừng hoạt động tài khoản sẽ thu hồi toàn bộ phiên đăng nhập. | SYNC-SEC-04 |
| IDX-SEC-059 | 93 | Admin có quyền buộc Staff đăng xuất khỏi tất cả thiết bị. | SYNC-SEC-04 |
| IDX-SEC-060 | 94 | Thiết bị tin cậy không được dùng để bỏ qua xác thực đối với thao tác bảo mật quan trọng của Admin. | SYNC-SEC-04 |
| IDX-SEC-061 | 100 | Mật khẩu lưu dưới dạng băm an toàn, ưu tiên Argon2id. | SYNC-SEC-05 |
| IDX-SEC-062 | 101 | Khóa bí mật TOTP được mã hóa khi lưu trữ. | SYNC-SEC-05 |
| IDX-SEC-063 | 102 | Không lưu mật khẩu, OTP hoặc mã khôi phục trong log. | SYNC-SEC-05 |
| IDX-SEC-064 | 103 | Toàn bộ giao tiếp xác thực sử dụng HTTPS khi triển khai thực tế. | SYNC-SEC-05 |
| IDX-SEC-065 | 104 | Mọi thay đổi chính sách bảo mật phải ghi lịch sử thao tác. | SYNC-SEC-05 |
| IDX-SEC-066 | 105 | Lưu lịch sử đăng nhập thành công, thất bại và các sự kiện xác thực quan trọng. | SYNC-SEC-05 |
| IDX-SEC-067 | 106 | Lưu lịch sử xuất file gồm người xuất, thời gian, module, phạm vi dữ liệu và kết quả. | SYNC-SEC-05 |
| IDX-SEC-068 | 107 | Không cho Staff chỉnh sửa hoặc xóa nhật ký bảo mật. | SYNC-SEC-05 |
| IDX-SEC-069 | 108 | Thay đổi thiết lập bảo mật không làm thay đổi dữ liệu hàng hóa, tồn kho, đơn hàng, công nợ hoặc doanh thu. | SYNC-SEC-05 |
| IDX-SEC-070 | 109 | Tắt yêu cầu 2FA bắt buộc cho Staff không tự động xóa phương thức 2FA đã đăng ký của từng tài khoản. | SYNC-SEC-05 |

### Khóa sổ — EXACT

Nguồn: [02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md](../../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md). Số dòng tính theo bản nguồn giữ nguyên trong ZIP.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
| --- | ---: | --- | --- |
| IDX-LOCK-001 | 20 | Giữ chức năng Khóa sổ trong nhóm Dữ liệu của trang Thiết lập. | SYNC-LOCK-01 |
| IDX-LOCK-002 | 21 | Chỉ chủ shop được truy cập và thay đổi thiết lập khóa sổ. | SYNC-LOCK-01 |
| IDX-LOCK-003 | 22 | Mặc định chức năng khóa sổ ở trạng thái tắt. | SYNC-LOCK-01 |
| IDX-LOCK-004 | 23 | Áp dụng chung cho toàn bộ cửa hàng. | SYNC-LOCK-01 |
| IDX-LOCK-005 | 24 | Không có thiết lập khóa sổ theo chi nhánh. | SYNC-LOCK-01 |
| IDX-LOCK-006 | 25 | Khi bật, hiển thị trường ngày khóa sổ. | SYNC-LOCK-01 |
| IDX-LOCK-007 | 26 | Ngày khóa sổ là thông tin bắt buộc. | SYNC-LOCK-01 |
| IDX-LOCK-008 | 27 | Không được chọn ngày khóa sổ trong tương lai. | SYNC-LOCK-01 |
| IDX-LOCK-009 | 28 | Hiển thị rõ phạm vi giao dịch bị khóa. | SYNC-LOCK-01 |
| IDX-LOCK-010 | 29 | Có popup xác nhận trước khi lưu thiết lập. | SYNC-LOCK-01 |
| IDX-LOCK-011 | 35 | Khóa sổ dựa trên thời gian giao dịch, không phải thời gian tạo bản ghi. | SYNC-LOCK-02 |
| IDX-LOCK-012 | 36 | Khóa tất cả giao dịch trước ngày khóa sổ, không bao gồm chính ngày khóa sổ. | SYNC-LOCK-02 |
| IDX-LOCK-013 | 37 | Sử dụng múi giờ Việt Nam UTC+7. | SYNC-LOCK-02 |
| IDX-LOCK-014 | 38 | Không cho phép tạo giao dịch mới có thời gian thuộc kỳ đã khóa. | SYNC-LOCK-02 |
| IDX-LOCK-015 | 39 | Không cho phép chuyển giao dịch từ kỳ chưa khóa về kỳ đã khóa. | SYNC-LOCK-02 |
| IDX-LOCK-016 | 40 | Không cho phép chuyển giao dịch từ kỳ đã khóa sang kỳ chưa khóa để né khóa sổ. | SYNC-LOCK-02 |
| IDX-LOCK-017 | 41 | Được phép tăng ngày khóa sổ để mở rộng phạm vi khóa. | SYNC-LOCK-02 |
| IDX-LOCK-018 | 42 | Khi giảm ngày khóa sổ, phải xác thực lại và nhập lý do. | SYNC-LOCK-02 |
| IDX-LOCK-019 | 43 | Mỗi thời điểm chỉ có một ngày khóa sổ đang áp dụng. | SYNC-LOCK-02 |
| IDX-LOCK-020 | 44 | Không tự động khóa sổ theo ngày, tháng hoặc năm. | SYNC-LOCK-02 |
| IDX-LOCK-021 | 50 | Vẫn được xem chi tiết giao dịch. | SYNC-LOCK-03 |
| IDX-LOCK-022 | 51 | Vẫn được in chứng từ nếu có quyền. | SYNC-LOCK-03 |
| IDX-LOCK-023 | 52 | Vẫn được xuất file nếu có quyền. | SYNC-LOCK-03 |
| IDX-LOCK-024 | 53 | Không cho phép chỉnh sửa thông tin chứng từ. | SYNC-LOCK-03 |
| IDX-LOCK-025 | 54 | Không cho phép sửa ghi chú trực tiếp trên chứng từ đã khóa. | SYNC-LOCK-03 |
| IDX-LOCK-026 | 55 | Không cho phép hủy giao dịch đã khóa. | SYNC-LOCK-03 |
| IDX-LOCK-027 | 56 | Không cho phép xóa giao dịch đã khóa. | SYNC-LOCK-03 |
| IDX-LOCK-028 | 57 | Không cho phép thay đổi số lượng, đơn giá, giảm giá và giá trị giao dịch. | SYNC-LOCK-03 |
| IDX-LOCK-029 | 58 | Không cho phép sửa phương thức thanh toán của khoản thanh toán đã khóa. | SYNC-LOCK-03 |
| IDX-LOCK-030 | 59 | Không cho phép thay đổi khách hàng, nhà cung cấp hoặc nhân viên trên chứng từ đã khóa. | SYNC-LOCK-03 |
| IDX-LOCK-031 | 60 | Được sao chép chứng từ nếu module nguồn hỗ trợ, nhưng chứng từ mới phải có ngày hợp lệ. | SYNC-LOCK-03 |
| IDX-LOCK-032 | 61 | Các thao tác chỉ mang tính cá nhân như đánh dấu sao vẫn được sử dụng. | SYNC-LOCK-03 |
| IDX-LOCK-033 | 62 | Hiển thị thông báo giải thích khi thao tác bị chặn bởi khóa sổ. | SYNC-LOCK-03 |
| IDX-LOCK-034 | 63 | Chủ shop cũng không được bỏ qua khóa sổ trực tiếp khi chỉnh sửa giao dịch. | SYNC-LOCK-03 |
| IDX-LOCK-035 | 69 | Khóa sổ không làm thay đổi số lượng tồn kho hiện tại. | SYNC-LOCK-04 |
| IDX-LOCK-036 | 70 | Khóa sổ không tự động tính lại giá vốn. | SYNC-LOCK-04 |
| IDX-LOCK-037 | 71 | Khóa sổ không tạo thêm phiếu thu hoặc phiếu chi. | SYNC-LOCK-04 |
| IDX-LOCK-038 | 72 | Khóa sổ không tự động tất toán công nợ. | SYNC-LOCK-04 |
| IDX-LOCK-039 | 73 | Đặt hàng không bị khóa trực tiếp, phù hợp baseline Đặt hàng. | SYNC-LOCK-04 |
| IDX-LOCK-040 | 74 | Không được tạo hóa đơn từ phiếu đặt hàng với ngày thuộc kỳ đã khóa. | SYNC-LOCK-04 |
| IDX-LOCK-041 | 75 | Cho phép trả hàng từ hóa đơn đã khóa nếu phiếu trả hàng được lập trong kỳ chưa khóa và đáp ứng quy tắc trả hàng. | SYNC-LOCK-04 |
| IDX-LOCK-042 | 76 | Phiếu trả hàng mới không được sửa ngược dữ liệu tài chính lịch sử của hóa đơn đã khóa. | SYNC-LOCK-04 |
| IDX-LOCK-043 | 77 | Cho phép thanh toán công nợ phát sinh từ hóa đơn cũ nếu khoản thanh toán được ghi nhận trong kỳ chưa khóa. | SYNC-LOCK-04 |
| IDX-LOCK-044 | 78 | Áp dụng tương tự với thanh toán công nợ nhà cung cấp. | SYNC-LOCK-04 |
| IDX-LOCK-045 | 79 | Điều chỉnh công nợ phải tạo giao dịch điều chỉnh mới trong kỳ chưa khóa. | SYNC-LOCK-04 |
| IDX-LOCK-046 | 80 | Phiếu kiểm kho nháp có ngày thuộc kỳ đã khóa phải được chuyển sang ngày hợp lệ theo quyền trước khi cân bằng kho; nếu không thì không được hoàn thành. | SYNC-LOCK-04 |
| IDX-LOCK-047 | 81 | Không cho phép sửa hoặc hủy phiếu kiểm kho đã cân bằng thuộc kỳ đã khóa. | SYNC-LOCK-04 |
| IDX-LOCK-048 | 82 | Vận đơn vẫn được cập nhật trạng thái giao hàng nếu không ghi đè dữ liệu tài chính, tồn kho đã khóa. | SYNC-LOCK-04 |
| IDX-LOCK-049 | 83 | Khi đơn chuyển hoàn cần hoàn kho hoặc hoàn tiền, ghi nhận giao dịch tương ứng trong kỳ chưa khóa, theo baseline Vận đơn và Trả hàng. | SYNC-LOCK-04 |
| IDX-LOCK-050 | 84 | Không cho phép thao tác hàng loạt làm thay đổi giao dịch đã khóa. | SYNC-LOCK-04 |
| IDX-LOCK-051 | 85 | Không được dùng Import file để vượt qua khóa sổ. | SYNC-LOCK-04 |
| IDX-LOCK-052 | 86 | Báo cáo vẫn sử dụng nguồn dữ liệu nghiệp vụ đã được thống nhất tại các module trước. | SYNC-LOCK-04 |
| IDX-LOCK-053 | 92 | Chỉ chủ shop được tắt khóa sổ. | SYNC-LOCK-05 |
| IDX-LOCK-054 | 93 | Hiển thị popup cảnh báo trước khi tắt. | SYNC-LOCK-05 |
| IDX-LOCK-055 | 94 | Bắt buộc nhập lý do khi tắt khóa sổ. | SYNC-LOCK-05 |
| IDX-LOCK-056 | 95 | Yêu cầu xác thực lại mật khẩu và 2FA nếu chính sách áp dụng trước khi tắt hoặc thu hẹp phạm vi khóa sổ. | SYNC-LOCK-05 |
| IDX-LOCK-057 | 96 | Tắt khóa sổ không tự động chỉnh sửa hay xóa dữ liệu. | SYNC-LOCK-05 |
| IDX-LOCK-058 | 97 | Tắt khóa sổ không đồng nghĩa với cấp thêm quyền cho nhân viên. | SYNC-LOCK-05 |
| IDX-LOCK-059 | 98 | Lưu lịch sử bật, tắt và thay đổi ngày khóa sổ. | SYNC-LOCK-05 |
| IDX-LOCK-060 | 99 | Lịch sử lưu người thực hiện, thời gian, giá trị trước/sau và lý do thay đổi. | SYNC-LOCK-05 |
| IDX-LOCK-061 | 100 | Không cho phép sửa hoặc xóa lịch sử khóa sổ thông qua giao diện nghiệp vụ. | SYNC-LOCK-05 |
| IDX-LOCK-062 | 101 | Liên kết với module Lịch sử thao tác. | SYNC-LOCK-05 |
| IDX-LOCK-063 | 107 | Kiểm tra khóa sổ tại Backend, không chỉ vô hiệu hóa nút ở Frontend. | SYNC-LOCK-06 |
| IDX-LOCK-064 | 108 | Kiểm tra khóa sổ đối với mọi API tạo, sửa, hủy và xóa giao dịch liên quan. | SYNC-LOCK-06 |
| IDX-LOCK-065 | 109 | Kiểm tra lại trạng thái khóa sổ ngay khi lưu giao dịch, kể cả khi form đã được mở từ trước. | SYNC-LOCK-06 |
| IDX-LOCK-066 | 110 | Nếu một nghiệp vụ liên quan nhiều chứng từ, phải kiểm tra toàn bộ trước khi ghi dữ liệu; nếu có xung đột khóa sổ thì không ghi một phần. | SYNC-LOCK-06 |
| IDX-LOCK-067 | 111 | Khi lưu thiết lập thất bại, giữ nguyên cấu hình cũ. | SYNC-LOCK-06 |
| IDX-LOCK-068 | 112 | Chống gửi trùng yêu cầu thay đổi thiết lập. | SYNC-LOCK-06 |
| IDX-LOCK-069 | 113 | Khóa sổ không thay thế các quy tắc phân quyền và giới hạn thay đổi thời gian giao dịch đã chốt tại Thiết lập Đơn hàng. | SYNC-LOCK-06 |
| IDX-LOCK-070 | 114 | Không triển khai mở khóa từng giao dịch, từng nhân viên hoặc từng module trong phiên bản đầu tiên. | SYNC-LOCK-06 |

### Lịch sử thao tác — EXACT

Nguồn: [02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md](../../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md). Số dòng tính theo bản nguồn giữ nguyên trong ZIP.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
| --- | ---: | --- | --- |
| IDX-AUDIT-001 | 20 | Đặt màn hình trong Thiết lập → Dữ liệu → Lịch sử thao tác. | SYNC-AUDIT-01 |
| IDX-AUDIT-002 | 21 | Chỉ chủ shop được truy cập màn hình này. | SYNC-AUDIT-01 |
| IDX-AUDIT-003 | 22 | Nhân viên không được cấp quyền xem lịch sử thao tác toàn hệ thống. | SYNC-AUDIT-01 |
| IDX-AUDIT-004 | 23 | Kiểm tra quyền truy cập tại Backend, không chỉ ẩn menu. | SYNC-AUDIT-01 |
| IDX-AUDIT-005 | 24 | Ghi nhận cả thao tác của chủ shop và nhân viên. | SYNC-AUDIT-01 |
| IDX-AUDIT-006 | 25 | Ghi nhận tác vụ tự động của hệ thống có ảnh hưởng đến nghiệp vụ. | SYNC-AUDIT-01 |
| IDX-AUDIT-007 | 26 | Lịch sử thao tác luôn được kích hoạt, không có nút bật/tắt. | SYNC-AUDIT-01 |
| IDX-AUDIT-008 | 27 | Không quản lý lịch sử theo chi nhánh. | SYNC-AUDIT-01 |
| IDX-AUDIT-009 | 28 | Không có chức năng sửa, xóa lịch sử trên giao diện. | SYNC-AUDIT-01 |
| IDX-AUDIT-010 | 29 | Không hỗ trợ hoàn tác giao dịch trực tiếp từ lịch sử thao tác. | SYNC-AUDIT-01 |
| IDX-AUDIT-011 | 35 | Giữ bố cục tổng thể như ảnh 1. | SYNC-AUDIT-02 |
| IDX-AUDIT-012 | 36 | Mặc định hiển thị 4 cột: Nhân viên, Tính năng, Thời gian, Chi tiết. | SYNC-AUDIT-02 |
| IDX-AUDIT-013 | 37 | Sắp xếp thao tác mới nhất lên đầu. | SYNC-AUDIT-02 |
| IDX-AUDIT-014 | 38 | Hiển thị thời gian đến giây, định dạng `dd/MM/yyyy HH:mm:ss`. | SYNC-AUDIT-02 |
| IDX-AUDIT-015 | 39 | Sử dụng múi giờ Việt Nam UTC+7. | SYNC-AUDIT-02 |
| IDX-AUDIT-016 | 40 | Hiển thị tên nhân viên thay vì chỉ hiển thị tên đăng nhập. | SYNC-AUDIT-02 |
| IDX-AUDIT-017 | 41 | Hiển thị nhãn Hệ thống đối với thao tác tự động. | SYNC-AUDIT-02 |
| IDX-AUDIT-018 | 42 | Nhân viên đã ngừng hoạt động vẫn xuất hiện trong lịch sử. | SYNC-AUDIT-02 |
| IDX-AUDIT-019 | 43 | Mặc định 20 dòng/trang. | SYNC-AUDIT-02 |
| IDX-AUDIT-020 | 44 | Cho phép chọn 10, 20, 50 hoặc 100 dòng/trang. | SYNC-AUDIT-02 |
| IDX-AUDIT-021 | 45 | Có trạng thái loading, không có dữ liệu và lỗi tải dữ liệu. | SYNC-AUDIT-02 |
| IDX-AUDIT-022 | 46 | Có thể tải lại danh sách mà không làm mất bộ lọc. | SYNC-AUDIT-02 |
| IDX-AUDIT-023 | 52 | Nút Lọc mở sidebar như ảnh 3. | SYNC-AUDIT-03 |
| IDX-AUDIT-024 | 53 | Sidebar bộ lọc mặc định đóng. | SYNC-AUDIT-03 |
| IDX-AUDIT-025 | 54 | Tìm kiếm theo từ khóa trong nội dung thao tác. | SYNC-AUDIT-03 |
| IDX-AUDIT-026 | 55 | Hỗ trợ tìm theo mã chứng từ hoặc mã đối tượng bị thay đổi. | SYNC-AUDIT-03 |
| IDX-AUDIT-027 | 56 | Tìm kiếm tiếng Việt có dấu và không dấu. | SYNC-AUDIT-03 |
| IDX-AUDIT-028 | 57 | Bộ lọc nhân viên cho phép chọn nhiều người. | SYNC-AUDIT-03 |
| IDX-AUDIT-029 | 58 | Bao gồm cả nhân viên đã ngừng hoạt động và tác nhân Hệ thống. | SYNC-AUDIT-03 |
| IDX-AUDIT-030 | 59 | Bộ lọc tính năng cho phép chọn nhiều tính năng. | SYNC-AUDIT-03 |
| IDX-AUDIT-031 | 60 | Chỉ hiển thị tính năng thuộc phạm vi dự án. | SYNC-AUDIT-03 |
| IDX-AUDIT-032 | 61 | Bộ lọc thao tác cho phép chọn nhiều loại thao tác. | SYNC-AUDIT-03 |
| IDX-AUDIT-033 | 62 | Mặc định thời gian là Hôm nay. | SYNC-AUDIT-03 |
| IDX-AUDIT-034 | 63 | Có Hôm nay, Hôm qua, 7 ngày qua, Tháng này, Tháng trước. | SYNC-AUDIT-03 |
| IDX-AUDIT-035 | 64 | Cho phép tùy chỉnh khoảng ngày. | SYNC-AUDIT-03 |
| IDX-AUDIT-036 | 65 | Cho phép chọn Toàn thời gian. | SYNC-AUDIT-03 |
| IDX-AUDIT-037 | 66 | Kiểm tra ngày bắt đầu không lớn hơn ngày kết thúc. | SYNC-AUDIT-03 |
| IDX-AUDIT-038 | 67 | Điều kiện OR trong cùng nhóm bộ lọc, AND giữa các nhóm. | SYNC-AUDIT-03 |
| IDX-AUDIT-039 | 68 | Nút Đặt lại khôi phục bộ lọc mặc định. | SYNC-AUDIT-03 |
| IDX-AUDIT-040 | 69 | Nút Đóng chỉ đóng sidebar, không xóa bộ lọc đang áp dụng. | SYNC-AUDIT-03 |
| IDX-AUDIT-041 | 70 | Khi thay đổi bộ lọc, danh sách quay về trang đầu tiên. | SYNC-AUDIT-03 |
| IDX-AUDIT-042 | 76 | Giữ menu tùy chỉnh cột như ảnh 4. | SYNC-AUDIT-04 |
| IDX-AUDIT-043 | 77 | Có tổng cộng 6 cột: Nhân viên, Tính năng, Thời gian, Chi tiết, Thao tác, Địa chỉ IP. | SYNC-AUDIT-04 |
| IDX-AUDIT-044 | 78 | Cột Thao tác và Địa chỉ IP mặc định ẩn. | SYNC-AUDIT-04 |
| IDX-AUDIT-045 | 79 | Loại bỏ hoàn toàn cột Chi nhánh. | SYNC-AUDIT-04 |
| IDX-AUDIT-046 | 80 | Phải giữ tối thiểu một cột hiển thị. | SYNC-AUDIT-04 |
| IDX-AUDIT-047 | 81 | Lưu cấu hình hiển thị theo tài khoản. | SYNC-AUDIT-04 |
| IDX-AUDIT-048 | 82 | Tái sử dụng chức năng tùy chỉnh cột chung của các module trước. | SYNC-AUDIT-04 |
| IDX-AUDIT-049 | 88 | Nhấn vào một dòng để mở chi tiết ngay dưới dòng đó. | SYNC-AUDIT-05 |
| IDX-AUDIT-050 | 89 | Chỉ mở chi tiết một bản ghi tại một thời điểm. | SYNC-AUDIT-05 |
| IDX-AUDIT-051 | 90 | Nhấn lại dòng đang mở để thu gọn. | SYNC-AUDIT-05 |
| IDX-AUDIT-052 | 91 | Hiển thị tab Chi tiết như ảnh 2. | SYNC-AUDIT-05 |
| IDX-AUDIT-053 | 92 | Hiển thị đầy đủ nội dung thay đổi, không cắt ngắn trong phần chi tiết. | SYNC-AUDIT-05 |
| IDX-AUDIT-054 | 93 | Đối với thao tác chỉnh sửa, hiển thị giá trị cũ → giá trị mới. | SYNC-AUDIT-05 |
| IDX-AUDIT-055 | 94 | Nếu thay đổi nhiều trường, mỗi trường hiển thị trên một dòng. | SYNC-AUDIT-05 |
| IDX-AUDIT-056 | 95 | Hiển thị mã chứng từ hoặc đối tượng liên quan nếu có. | SYNC-AUDIT-05 |
| IDX-AUDIT-057 | 96 | Cho phép điều hướng đến chứng từ liên quan khi còn tồn tại và có quyền truy cập. | SYNC-AUDIT-05 |
| IDX-AUDIT-058 | 97 | Nếu đối tượng đã bị xóa hoặc ngừng hoạt động, lịch sử vẫn được giữ nguyên. | SYNC-AUDIT-05 |
| IDX-AUDIT-059 | 103 | Ghi nhận tạo mới dữ liệu. | SYNC-AUDIT-06 |
| IDX-AUDIT-060 | 104 | Ghi nhận chỉnh sửa dữ liệu. | SYNC-AUDIT-06 |
| IDX-AUDIT-061 | 105 | Ghi nhận xóa dữ liệu đối với chức năng cho phép xóa. | SYNC-AUDIT-06 |
| IDX-AUDIT-062 | 106 | Ghi nhận hủy chứng từ. | SYNC-AUDIT-06 |
| IDX-AUDIT-063 | 107 | Ghi nhận hoàn thành và xác nhận giao dịch. | SYNC-AUDIT-06 |
| IDX-AUDIT-064 | 108 | Ghi nhận ngừng hoạt động và kích hoạt lại. | SYNC-AUDIT-06 |
| IDX-AUDIT-065 | 109 | Ghi nhận import và export file. | SYNC-AUDIT-06 |
| IDX-AUDIT-066 | 110 | Ghi nhận thay đổi giá bán, bảng giá và giá vốn. | SYNC-AUDIT-06 |
| IDX-AUDIT-067 | 111 | Ghi nhận điều chỉnh tồn kho và hoàn thành kiểm kho. | SYNC-AUDIT-06 |
| IDX-AUDIT-068 | 112 | Ghi nhận thu tiền, chi tiền, hoàn tiền và thanh toán công nợ. | SYNC-AUDIT-06 |
| IDX-AUDIT-069 | 113 | Ghi nhận điều chỉnh công nợ. | SYNC-AUDIT-06 |
| IDX-AUDIT-070 | 114 | Ghi nhận thay đổi trạng thái giao hàng. | SYNC-AUDIT-06 |
| IDX-AUDIT-071 | 115 | Ghi nhận tạo tài khoản, khóa tài khoản, đặt lại mật khẩu. | SYNC-AUDIT-06 |
| IDX-AUDIT-072 | 116 | Ghi nhận tạo, sửa vai trò và thay đổi phân quyền. | SYNC-AUDIT-06 |
| IDX-AUDIT-073 | 117 | Ghi nhận thay đổi tất cả thiết lập nghiệp vụ. | SYNC-AUDIT-06 |
| IDX-AUDIT-074 | 118 | Ghi nhận bật, tắt và thay đổi ngày khóa sổ. | SYNC-AUDIT-06 |
| IDX-AUDIT-075 | 119 | Ghi nhận đăng nhập thành công, thất bại và sự kiện xác thực bảo mật quan trọng. | SYNC-AUDIT-06 |
| IDX-AUDIT-076 | 120 | Không ghi nhận thao tác thông thường như cuộn trang, tìm kiếm, lọc hoặc mở popup. | SYNC-AUDIT-06 |
| IDX-AUDIT-077 | 126 | Giữ nút Xuất file trên thanh công cụ. | SYNC-AUDIT-07 |
| IDX-AUDIT-078 | 127 | Hỗ trợ định dạng Excel `.xlsx`. | SYNC-AUDIT-07 |
| IDX-AUDIT-079 | 128 | Xuất toàn bộ kết quả phù hợp bộ lọc, không giới hạn trang hiện tại. | SYNC-AUDIT-07 |
| IDX-AUDIT-080 | 129 | File xuất bao gồm đầy đủ 6 cột lịch sử, không phụ thuộc cấu hình ẩn cột. | SYNC-AUDIT-07 |
| IDX-AUDIT-081 | 130 | Yêu cầu xác thực lại mật khẩu chủ shop trước khi xuất lịch sử. | SYNC-AUDIT-07 |
| IDX-AUDIT-082 | 131 | Chính thao tác xuất file lịch sử cũng được ghi Audit Log. | SYNC-AUDIT-07 |
| IDX-AUDIT-083 | 132 | Không xuất file chứa mật khẩu, OTP, token hoặc dữ liệu xác thực bí mật. | SYNC-AUDIT-07 |
| IDX-AUDIT-084 | 133 | Bảo vệ nội dung Excel khỏi Formula Injection. | SYNC-AUDIT-07 |
| IDX-AUDIT-085 | 139 | Mỗi bản ghi lịch sử có ID duy nhất. | SYNC-AUDIT-08 |
| IDX-AUDIT-086 | 140 | Lưu ID người thực hiện và tên hiển thị tại thời điểm thao tác. | SYNC-AUDIT-08 |
| IDX-AUDIT-087 | 141 | Khi nhân viên đổi tên, lịch sử cũ không bị ghi đè. | SYNC-AUDIT-08 |
| IDX-AUDIT-088 | 142 | Lưu thời gian thực hiện do Backend xác định. | SYNC-AUDIT-08 |
| IDX-AUDIT-089 | 143 | Phân biệt thời gian thực hiện thao tác với ngày nghiệp vụ của chứng từ. | SYNC-AUDIT-08 |
| IDX-AUDIT-090 | 144 | Lưu địa chỉ IP từ nguồn đáng tin cậy tại Backend. | SYNC-AUDIT-08 |
| IDX-AUDIT-091 | 145 | Lưu dữ liệu trước và sau khi chỉnh sửa dưới dạng có cấu trúc. | SYNC-AUDIT-08 |
| IDX-AUDIT-092 | 146 | Chỉ ghi nhận những trường thực sự thay đổi. | SYNC-AUDIT-08 |
| IDX-AUDIT-093 | 147 | Không lưu mật khẩu thô, OTP, access token, refresh token hoặc session cookie. | SYNC-AUDIT-08 |
| IDX-AUDIT-094 | 148 | Che thông tin cá nhân và thông tin tài khoản ngân hàng nhạy cảm khi không cần thiết. | SYNC-AUDIT-08 |
| IDX-AUDIT-095 | 149 | Ghi nhận lịch sử tại Backend, không phụ thuộc Frontend gửi nội dung log. | SYNC-AUDIT-08 |
| IDX-AUDIT-096 | 150 | Giao dịch nghiệp vụ quan trọng và sự kiện audit phải được lưu nhất quán, không để thất lạc lịch sử khi giao dịch thành công. | SYNC-AUDIT-08 |
| IDX-AUDIT-097 | 151 | Giao dịch thất bại không được ghi thành thao tác thành công; sự kiện bảo mật thất bại được ghi riêng. | SYNC-AUDIT-08 |
| IDX-AUDIT-098 | 152 | Chống tạo bản ghi trùng lặp khi retry giao dịch. | SYNC-AUDIT-08 |
| IDX-AUDIT-099 | 153 | Liên kết các thao tác phát sinh từ cùng một giao dịch bằng mã tham chiếu chung. | SYNC-AUDIT-08 |
| IDX-AUDIT-100 | 154 | Tạo chỉ mục phục vụ tìm kiếm theo thời gian, người dùng, tính năng và thao tác. | SYNC-AUDIT-08 |
| IDX-AUDIT-101 | 155 | Dữ liệu lịch sử được phân trang tại Backend. | SYNC-AUDIT-08 |
| IDX-AUDIT-102 | 156 | Không cho tài khoản ứng dụng thông thường cập nhật hoặc xóa bản ghi audit đã tạo. | SYNC-AUDIT-08 |
| IDX-AUDIT-103 | 157 | Sao lưu dữ liệu lịch sử cùng dữ liệu hệ thống. | SYNC-AUDIT-08 |
| IDX-AUDIT-104 | 158 | Chưa tự động xóa lịch sử khi chưa có chính sách lưu trữ được phê duyệt. | SYNC-AUDIT-08 |
| IDX-AUDIT-105 | 159 | Không xây dựng riêng hệ thống SIEM hoặc giám sát bảo mật doanh nghiệp phức tạp. | SYNC-AUDIT-08 |

### Hàng hóa — EXACT

Nguồn: [07-management/decisions/settings-goods-decisions-v1.0.md](../decisions/settings-goods-decisions-v1.0.md). Số dòng tính theo bản nguồn giữ nguyên trong ZIP.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
| --- | ---: | --- | --- |
| IDX-GOODS-001 | 9 | Chỉ chủ shop (Admin) được truy cập Thiết lập Hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-002 | 10 | Nút bánh răng tại các trang nghiệp vụ Hàng hóa điều hướng đến thiết lập tương ứng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-003 | 11 | Giữ bố cục sidebar bên trái, nội dung ở giữa và mục lục điều hướng bên phải. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-004 | 12 | Mục lục bên phải tự cập nhật theo vị trí cuộn trang. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-005 | 13 | Thanh tìm kiếm hỗ trợ tiếng Việt có dấu và không dấu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-006 | 14 | Kết quả tìm kiếm cho phép điều hướng trực tiếp đến chức năng thiết lập tương ứng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-007 | 15 | Hiển thị số lượng đơn vị tính, thuộc tính, nhóm hàng, thương hiệu và vị trí hiện có. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-008 | 16 | Khi chưa có dữ liệu, hiển thị trạng thái trống và nút tạo mới tương ứng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-009 | 17 | Giữ nút quay lại từ các trang danh mục con về Thiết lập Hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-010 | 18 | Bỏ quảng cáo, hotline KiotViet, thông báo dùng thử và liên kết hướng dẫn của KiotViet. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-011 | 24 | Mã vạch hàng hóa luôn được hỗ trợ, không có công tắc tắt toàn hệ thống. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-012 | 25 | Không bắt buộc mọi SKU phải có mã vạch. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-013 | 26 | Giữ quy tắc kiểm tra trùng mã vạch đã chốt trong module Hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-014 | 27 | Bỏ chức năng tự động gợi ý tên, mã, mô tả và hình ảnh từ cơ sở dữ liệu KiotViet. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-015 | 28 | Không xây dựng thêm hệ thống AI gợi ý thông tin hàng hóa trong phạm vi hiện tại. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-016 | 34 | Giữ trang quản lý danh mục đơn vị tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-017 | 35 | Đơn vị tính luôn được hỗ trợ, không cho tắt toàn hệ thống. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-018 | 36 | Bổ sung nút + Tạo đơn vị tính ngay tại trang này. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-019 | 37 | Form tạo gồm tên đơn vị tính, Bỏ qua và Lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-020 | 38 | Tên đơn vị tính bắt buộc, không trùng sau khi chuẩn hóa khoảng trắng và chữ hoa/thường. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-021 | 39 | Danh sách hiển thị tên đơn vị tính, số hàng hóa đang sử dụng và thao tác. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-022 | 40 | Cho phép chỉnh sửa tên đơn vị tính, giữ nguyên ID liên kết. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-023 | 41 | Chỉ cho xóa đơn vị tính chưa được tham chiếu bởi hàng hóa hoặc giao dịch. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-024 | 42 | Hệ số quy đổi được thiết lập tại từng hàng hóa, không đặt chung cho toàn bộ đơn vị tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-025 | 43 | Không thay đổi hệ số quy đổi, số lượng tồn kho hoặc dữ liệu chứng từ khi đổi tên đơn vị tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-026 | 49 | Giữ trang quản lý thuộc tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-027 | 50 | Thuộc tính luôn được hỗ trợ nhưng không bắt buộc sử dụng cho mọi sản phẩm. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-028 | 51 | Giữ nút Tạo thuộc tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-029 | 52 | Form tạo thuộc tính chỉ yêu cầu tên thuộc tính như ảnh 4. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-030 | 53 | Không cho tạo thuộc tính trùng tên. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-031 | 54 | Cho phép tìm kiếm và chỉnh sửa tên thuộc tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-032 | 55 | Giá trị thuộc tính được khai báo khi tạo hoặc chỉnh sửa hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-033 | 56 | Đổi tên thuộc tính không làm thay đổi SKU, mã vạch, giá bán hoặc tồn kho. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-034 | 57 | Chỉ cho xóa thuộc tính chưa được sử dụng hoặc tham chiếu trong giao dịch. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-035 | 58 | Không tự động tạo, gộp hoặc xóa biến thể SKU khi chỉnh sửa danh mục thuộc tính. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-036 | 64 | Giữ mô hình nhóm hàng dạng cây cha – con. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-037 | 65 | Cho phép mở rộng và thu gọn nhóm cha. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-038 | 66 | Danh sách gồm Tên nhóm hàng, SL hàng hóa và Thao tác. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-039 | 67 | SL hàng hóa tính theo hàng hóa được gán trực tiếp vào nhóm, không cộng nhóm con. Dùng thống nhất quy ước đếm của module Hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-040 | 68 | Form tạo nhóm hàng gồm Tên nhóm hàng và Nhóm cha. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-041 | 69 | Không chọn nhóm cha thì tạo nhóm cấp cao nhất. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-042 | 70 | Tên nhóm hàng bắt buộc và không trùng trong cùng một cấp, cùng nhóm cha. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-043 | 71 | Cho phép chỉnh sửa tên và thay đổi nhóm cha. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-044 | 72 | Không cho chọn chính nó hoặc nhóm con của nó làm nhóm cha, tránh vòng lặp. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-045 | 73 | Giữ popup Đổi thứ tự hiển thị nhóm hàng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-046 | 74 | Cho phép kéo thả để thay đổi thứ tự các nhóm cùng cấp. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-047 | 75 | Kéo thả chỉ thay đổi thứ tự, không tự động thay đổi nhóm cha. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-048 | 76 | Thứ tự hiển thị được áp dụng thống nhất tại các bộ lọc nhóm hàng trên toàn hệ thống. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-049 | 77 | Không cho xóa nhóm đang chứa hàng hóa hoặc có nhóm con. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-050 | 78 | Xóa nhóm không được dẫn đến xóa hàng hóa, SKU, tồn kho hoặc chứng từ liên quan. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-051 | 84 | Giữ trang quản lý thương hiệu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-052 | 85 | Form tạo thương hiệu gồm tên thương hiệu, Bỏ qua và Lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-053 | 86 | Tên thương hiệu bắt buộc và không được trùng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-054 | 87 | Danh sách gồm tên thương hiệu, số hàng hóa sử dụng và thao tác. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-055 | 88 | Cho phép tìm kiếm, tạo mới và chỉnh sửa thương hiệu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-056 | 89 | Mỗi hàng hóa được gán tối đa một thương hiệu theo baseline đã chốt. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-057 | 90 | Không cho xóa thương hiệu đang được sử dụng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-058 | 91 | Đổi tên thương hiệu cập nhật thông tin danh mục hiện tại, không thay đổi giá trị giao dịch lịch sử. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-059 | 97 | Giữ chức năng quản lý vị trí lưu trữ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-060 | 98 | Form tạo vị trí gồm tên vị trí, Bỏ qua và Lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-061 | 99 | Tên vị trí bắt buộc và không được trùng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-062 | 100 | Danh sách gồm tên vị trí, số hàng hóa sử dụng và thao tác. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-063 | 101 | Cho phép tìm kiếm và chỉnh sửa vị trí. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-064 | 102 | Một SKU có thể được gán nhiều vị trí trong cùng một kho. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-065 | 103 | Vị trí chỉ hỗ trợ tìm kiếm, sắp xếp và kiểm kê, không tạo tồn kho độc lập theo từng kệ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-066 | 104 | Không cho xóa vị trí đang được hàng hóa sử dụng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-067 | 110 | Chỉ sử dụng phương pháp giá vốn bình quân gia quyền di động đã chốt. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-068 | 111 | Bỏ lựa chọn Giá vốn cố định. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-069 | 112 | Hiển thị phương pháp tính giá vốn dưới dạng thông tin chỉ đọc, kể cả đối với Admin. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-070 | 113 | Việc tính lại giá vốn tuân theo nghiệp vụ kho đã đặc tả, không xử lý riêng tại trang Thiết lập. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-071 | 114 | Không cho sửa trực tiếp giá vốn lịch sử từ trang Thiết lập. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-072 | 115 | Không cho bán hàng hoặc xuất hàng vượt số lượng tồn kho khả dụng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-073 | 116 | Backend phải kiểm tra lại tồn kho trước khi xác nhận giao dịch, không chỉ kiểm tra trên giao diện. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-074 | 117 | Phiếu đặt hàng không làm thay đổi tồn kho và không giữ hàng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-075 | 118 | Quản lý theo lô và hạn sử dụng để Pending, chưa cho bật khi nghiệp vụ liên quan chưa được đặc tả đầy đủ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-076 | 124 | Bỏ bảo hành hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-077 | 125 | Bỏ bảo trì hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-078 | 126 | Bỏ yêu cầu sửa chữa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-079 | 127 | Bỏ sản xuất hàng hóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-080 | 128 | Bỏ quản lý nguyên liệu và định mức sản xuất. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-081 | 129 | Bỏ phân quyền nhân viên theo từng nhóm hàng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-082 | 130 | Giữ phân quyền theo module và hành động nghiệp vụ tại Quản lý người dùng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-083 | 136 | Giữ mục Cho phép thay đổi thời gian giao dịch dưới dạng liên kết đến Thiết lập Đơn hàng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-084 | 137 | Chỉ có một nơi định nghĩa chính sách thay đổi thời gian giao dịch, tránh cấu hình mâu thuẫn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-085 | 138 | Hiển thị chính sách không cho xuất vượt tồn kho dưới dạng chỉ đọc. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-086 | 139 | Không tạo thêm cấu hình quản lý đa chi nhánh hoặc đa kho. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-087 | 140 | Không hiển thị các thiết lập chưa được hỗ trợ dưới dạng công tắc có thể bật. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-088 | 146 | Các danh mục thiết lập là nguồn dữ liệu dùng chung duy nhất. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-089 | 147 | Không tạo bảng danh mục riêng cho từng module nghiệp vụ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-090 | 148 | Sau khi tạo danh mục thành công, các dropdown liên quan phải nhận được dữ liệu mới. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-091 | 149 | Tái sử dụng chức năng tạo nhanh danh mục tại form Hàng hóa theo quyền đã chốt, không cấp thêm quyền cho nhân viên. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-092 | 150 | Khi chỉnh sửa danh mục, giữ nguyên ID nội bộ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-093 | 151 | Kiểm tra dữ liệu trùng lặp tại cả frontend và backend. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-094 | 152 | Tự động loại bỏ khoảng trắng thừa khi nhập tên danh mục. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-095 | 153 | Đề xuất giới hạn tên danh mục tối đa 100 ký tự. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-096 | 154 | Nút Lưu chỉ hoạt động khi dữ liệu hợp lệ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-097 | 155 | Nút Bỏ qua không làm thay đổi dữ liệu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-098 | 156 | Cảnh báo khi đóng form có nội dung đã thay đổi nhưng chưa lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-099 | 157 | Chống tạo trùng bản ghi khi nhấn nút Lưu nhiều lần. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-100 | 158 | Hiển thị popup xác nhận trước khi xóa danh mục. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-101 | 159 | Kiểm tra liên kết dữ liệu tại backend trước khi thực hiện xóa. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-102 | 160 | Ghi lịch sử tạo, sửa, xóa và thay đổi thứ tự danh mục. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-103 | 161 | Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau thay đổi. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-104 | 162 | Xử lý đầy đủ trạng thái Loading, Empty, Error và Success. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-GOODS-105 | 163 | Mọi thay đổi danh mục không được trực tiếp phát sinh giao dịch kho, công nợ hoặc sổ quỹ. | AC/TC nguồn (chưa đối chiếu từng câu) |

### Mẫu in — EXACT

Nguồn: [02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md](../../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md). Số dòng tính theo bản nguồn giữ nguyên trong ZIP.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
| --- | ---: | --- | --- |
| IDX-PRINT-001 | 35 | Mở tab trình duyệt mới khi nhấn Mẫu in trong Thiết lập. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-002 | 36 | Giữ thanh điều hướng chung tại trang Quản lý mẫu in. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-003 | 37 | Chỉ chủ shop truy cập trang quản lý mẫu in. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-004 | 38 | Nhân viên có quyền in chứng từ tương ứng được dùng mẫu, không được chỉnh sửa mẫu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-005 | 39 | Giữ 9 mẫu in đã đề xuất: hóa đơn, trả hàng, đổi trả, giao hàng, đặt hàng, nhập hàng, trả hàng nhập, phiếu thu, phiếu chi. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-006 | 40 | Bổ sung Phiếu kiểm kho. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-007 | 41 | Loại bỏ 8 mẫu ngoài scope liệt kê ở mục 1. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-008 | 42 | Sidebar gồm Đơn hàng, Hàng hóa, Mua hàng, Sổ quỹ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-009 | 43 | Mặc định mở Hóa đơn từ Thiết lập. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-010 | 44 | Không triển khai phạm vi áp dụng theo chi nhánh. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-011 | 48 | Sidebar xuyên suốt các trang quản lý mẫu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-012 | 49 | Highlight mục đang chọn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-013 | 50 | + Tạo mẫu in luôn có ở góc trên bên phải. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-014 | 51 | Dropdown chỉ chứa loại chứng từ thuộc scope. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-015 | 52 | Mỗi loại có thể có nhiều mẫu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-016 | 53 | Hiển thị mẫu bằng tab hoặc danh sách khi có nhiều mẫu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-017 | 54 | Xem trước mẫu đang chọn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-018 | 55 | Một mẫu mặc định cho mỗi loại. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-019 | 56 | Cung cấp sẵn mẫu mặc định ban đầu cho từng loại. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-020 | 57 | Không xóa mẫu cuối cùng còn lại của loại chứng từ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-021 | 61 | Tạo mới và chỉnh sửa chung editor. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-022 | 62 | Editor toàn màn hình trong tab quản lý. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-023 | 63 | Cho đặt tên mẫu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-024 | 64 | Tên bắt buộc. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-025 | 65 | Tên không trùng trong cùng loại chứng từ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-026 | 66 | Tạo mới mặc định dùng mẫu gợi ý có sẵn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-027 | 67 | Chỉnh sửa tải đúng nội dung đã lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-028 | 68 | Có thể tạo nhiều mẫu từ cùng một gợi ý. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-029 | 69 | Có thể sao chép mẫu hiện có thành mẫu mới. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-030 | 70 | Cảnh báo đóng/rời trang khi có thay đổi chưa lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-031 | 74 | Editor WYSIWYG. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-032 | 75 | Chỉnh sửa văn bản tự do. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-033 | 76 | Chọn font hỗ trợ tiếng Việt. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-034 | 77 | Tăng giảm cỡ chữ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-035 | 78 | In đậm, nghiêng, gạch chân. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-036 | 79 | Chỉ số trên/dưới. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-037 | 80 | Căn trái, giữa, phải. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-038 | 81 | Danh sách và thụt lề. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-039 | 82 | Màu chữ và màu nền. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-040 | 83 | Chèn hình ảnh. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-041 | 84 | Chèn/chỉnh bảng, hàng, cột. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-042 | 85 | Đường kẻ phân cách. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-043 | 86 | Undo, Redo, Copy, Cut, Paste trong giới hạn trình duyệt. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-044 | 87 | Source cho chỉnh HTML. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-045 | 88 | Source chỉ chấp nhận HTML/CSS an toàn; không chạy JS hay tải nội dung tùy ý bên ngoài. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-046 | 92 | Gõ `/` mở danh sách trường chèn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-047 | 93 | Tìm kiếm trường theo tên. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-048 | 94 | Trường hiển thị dạng tag. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-049 | 95 | Xóa từng tag. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-050 | 96 | Danh sách trường riêng theo loại chứng từ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-051 | 97 | Logo/tên/địa chỉ/điện thoại lấy từ Thiết lập Thông tin cửa hàng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-052 | 98 | Không dùng trường chi nhánh. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-053 | 99 | Thông tin khách hàng lấy từ giao dịch và thông tin đã lưu trên chứng từ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-054 | 100 | Thông tin NCC lấy từ chứng từ nhập/trả hàng nhập. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-055 | 101 | Tên nhân viên từ nhân viên phụ trách giao dịch tương ứng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-056 | 102 | Bảng hàng tự lặp theo số dòng thực tế. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-057 | 103 | Giá trị thiếu để trống hoặc theo quy tắc từng trường, không in null/undefined. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-058 | 104 | Editor không tự thay đổi hay tính lại số tiền chứng từ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-059 | 108 | K58. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-060 | 109 | K80. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-061 | 110 | A5. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-062 | 111 | A4. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-063 | 112 | A4/A5 hỗ trợ dọc và ngang. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-064 | 113 | K58/K80 chỉ dọc, chiều dài linh hoạt. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-065 | 114 | 9 mẫu gợi ý hóa đơn thông thường: K58 mẫu 1/2, K80 mẫu 1/2, A5 mẫu 1/2/3, A4 mẫu 1/2. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-066 | 115 | Bỏ mẫu Sau thuế. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-067 | 116 | Xác nhận trước khi thay thế mẫu gợi ý nếu nội dung chưa lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-068 | 120 | Hai vùng: soạn thảo trái, xem trước phải. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-069 | 121 | Preview tự cập nhật khi nội dung thay đổi. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-070 | 122 | Preview sử dụng dữ liệu giả lập, không chọn ngẫu nhiên khách thật. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-071 | 123 | Phóng to/thu nhỏ preview. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-072 | 124 | Zoom không ảnh hưởng kích thước in thực tế. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-073 | 125 | In thử nội dung hiện tại kể cả chưa lưu. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-074 | 126 | In thử không tạo giao dịch mới. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-075 | 127 | Hộp thoại in của trình duyệt, chưa cần tích hợp máy in riêng. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-076 | 131 | Đặt lại khôi phục mẫu gợi ý gốc tương ứng sau xác nhận. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-077 | 132 | Lưu tên, nội dung, khổ và hướng giấy. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-078 | 133 | Chỉ nội dung đã lưu được dùng để in thực tế. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-079 | 134 | Chọn mẫu khi có nhiều mẫu cùng loại. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-080 | 135 | Chủ shop đổi mẫu mặc định. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-081 | 136 | Không tự chèn QR thanh toán vào mẫu mặc định; QR ngoài scope. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-082 | 137 | Sửa mẫu không ảnh hưởng giao dịch, tồn kho, công nợ, doanh thu, sổ quỹ. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-083 | 138 | In lại dùng dữ liệu lịch sử chứng từ và bố cục mẫu đang chọn. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-084 | 139 | Audit tạo, sửa, xóa, đổi mặc định. | AC/TC nguồn (chưa đối chiếu từng câu) |
| IDX-PRINT-085 | 140 | Kiểm quyền backend, lưu an toàn, chống lưu trùng khi nhấn lặp. | AC/TC nguồn (chưa đối chiếu từng câu) |


## 186 quyết định bổ sung v1.6

| Mã truy vết (không phải FT) | Dòng TXT | Nguyên văn | Nguồn spec / test |
|---|---:|---|---|
| IDX-PUR-001 | 42 | Giữ mục Mua hàng trong sidebar Thiết lập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-002 | 43 | Chỉ chủ shop/Admin có quyền truy cập thiết lập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-003 | 44 | Nút cài đặt tại Nhà cung cấp, Nhập hàng và Trả hàng nhập điều hướng đến Thiết lập Mua hàng. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-004 | 45 | Tái sử dụng giao diện, sidebar và thanh tìm kiếm thiết lập chung. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-005 | 46 | Loại bỏ quản lý nhà cung cấp theo chi nhánh. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-006 | 47 | Quản lý danh sách và công nợ NCC tập trung toàn cửa hàng. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-007 | 48 | Không triển khai chức năng Đặt hàng nhập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-008 | 49 | Không triển khai chức năng Mua dịch vụ. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-009 | 50 | Không thêm menu nghiệp vụ mới vào module Mua hàng. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-010 | 51 | Loại bỏ đường dẫn hướng dẫn, quảng cáo và dịch vụ riêng của KiotViet. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-011 | 58 | Giữ Quản lý chi phí nhập hàng ở trạng thái Pending. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-012 | 59 | Chưa cho phép bật chức năng khi chưa hoàn thiện nghiệp vụ. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-013 | 60 | Chưa tạo danh mục loại chi phí nhập hàng riêng. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-014 | 61 | Chưa bổ sung trường chi phí nhập hàng vào phiếu nhập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-015 | 62 | Chưa tự động phân bổ chi phí vào giá vốn SKU. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-016 | 63 | Chưa tự động cộng chi phí phát sinh vào công nợ NCC. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-017 | 64 | Chưa tự động tạo phiếu chi từ thiết lập này. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-018 | 65 | Chi phí phát sinh thực tế vẫn có thể ghi nhận qua Sổ quỹ theo nghiệp vụ đã chốt. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-019 | 66 | Không ghi nhận trùng chi phí giữa Sổ quỹ và giá vốn khi tích hợp sau này. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-020 | 67 | Khi triển khai chức năng này, phải xác nhận lại phương pháp phân bổ và xử lý trả hàng nhập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-021 | 71 | Giữ nguyên phương pháp giá vốn bình quân gia quyền di động. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-022 | 72 | Không thay đổi công thức tính giá nhập cuối. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-023 | 73 | Không thay đổi quy tắc tính giá vốn khi trả hàng nhập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-024 | 74 | Không thay đổi tồn kho khi truy cập hoặc chỉnh sửa thiết lập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-025 | 75 | Không cho phép trả hàng nhập vượt tồn kho. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-026 | 76 | Không tính lại giá vốn hoặc sửa chứng từ lịch sử từ trang thiết lập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-027 | 77 | Chi tiền nhập hàng chỉ ghi nhận số tiền thực tế đã trả. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-028 | 78 | NCC hoàn tiền mới phát sinh phiếu thu tương ứng; cấn trừ công nợ không sinh dòng tiền. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-029 | 82 | Nhân viên không có quyền thay đổi thiết lập Mua hàng. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-030 | 83 | Kiểm tra quyền ở cả frontend và backend. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-031 | 84 | Các thiết lập được triển khai sau này phải ghi lịch sử thao tác, người sửa, thời gian, giá trị cũ và mới. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-032 | 85 | Chức năng ngoài phạm vi không xuất hiện trong kết quả tìm kiếm thiết lập. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-033 | 86 | Không sử dụng dữ liệu giả để mô phỏng chức năng Pending. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-034 | 87 | Dữ liệu và cấu hình phải sử dụng chung với module nghiệp vụ, không tạo nguồn dữ liệu trùng lặp. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-PUR-035 | 88 | Việc mở trang hoặc xem thiết lập không phát sinh giao dịch tài chính hay biến động kho. | [SCR-SETTINGS-PURCHASE-001](../../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-001 | 35 | Tạm đặt mã màn hình SCR-SET-ORDER-001. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-002 | 36 | Chỉ chủ shop/Admin được truy cập và thay đổi thiết lập. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-003 | 37 | Nút cài đặt tại các trang thuộc module Đơn hàng điều hướng đến trang thiết lập này. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-004 | 38 | Sử dụng chung bố cục với Thiết lập Hàng hóa và Mua hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-005 | 39 | Giữ thanh tìm kiếm thiết lập. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-006 | 40 | Sidebar bên phải chỉ hiển thị hai mục: Quản lý đơn hàng và Mã giao dịch. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-007 | 41 | Các thay đổi thiết lập phải được lưu vào cơ sở dữ liệu, có hiệu lực trên toàn hệ thống. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-008 | 42 | Ghi lịch sử thao tác gồm người thay đổi, thời gian, giá trị cũ và giá trị mới. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-009 | 44 | Chức năng Đặt hàng luôn được bật. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-010 | 45 | Không cần công tắc tắt chức năng Đặt hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-011 | 46 | Luôn cho phép đặt hàng khi hết tồn kho. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-012 | 47 | Được phép đặt số lượng lớn hơn tồn kho hiện tại. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-013 | 48 | Phiếu đặt hàng không giữ hàng, không trừ tồn kho và không làm thay đổi giá vốn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-014 | 49 | Hàng hóa đã được đặt trước vẫn được bán cho khách hàng khác nếu đủ tồn thực tế. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-015 | 50 | Loại bỏ chức năng chuyển đơn đặt hàng sang chi nhánh khác. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-016 | 51 | Không cho phép hóa đơn bán hàng hoặc các nghiệp vụ xuất kho làm tồn kho âm. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-017 | 52 | Khi xử lý đơn đặt hàng để tạo hóa đơn, hệ thống phải kiểm tra lại tồn kho thực tế. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-018 | 53 | Kiểm tra tồn kho tại backend ngay trước khi hoàn tất giao dịch, tránh trường hợp hai nhân viên bán đồng thời cùng một sản phẩm vượt tồn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-019 | 55 | Giữ công tắc Hiển thị xác nhận trước khi hoàn thành đơn hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-020 | 56 | Đề xuất mặc định bật công tắc này. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-021 | 57 | Áp dụng cho cả Bán nhanh, Bán thường và Bán giao hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-022 | 58 | Popup xác nhận hiển thị tổng tiền, giảm giá, khách cần trả, tiền đã thanh toán và số tiền còn thiếu nếu có. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-023 | 59 | Nhấn Bỏ qua sẽ quay lại màn hình bán hàng, không mất dữ liệu đang nhập. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-024 | 60 | Chỉ hoàn tất giao dịch khi người dùng xác nhận và dữ liệu hợp lệ. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-025 | 61 | Chống nhấn nút Thanh toán nhiều lần gây tạo trùng hóa đơn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-026 | 62 | Bỏ chức năng tự động hoàn thành đơn hàng khi quét QR thành công; giữ nghiệp vụ xác nhận thanh toán và COD thủ công. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-027 | 63 | Chức năng in báo giá trước khi hoàn tất giao dịch để Pending; không ảnh hưởng chức năng in hóa đơn hiện có. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-028 | 65 | Giữ công tắc Giới hạn thời gian trả hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-029 | 66 | Mặc định tắt. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-030 | 67 | Khi bật, cho phép chủ shop nhập số ngày được phép trả hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-031 | 68 | Số ngày phải là số nguyên dương. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-032 | 69 | Thời hạn tính từ thời điểm hoàn thành hóa đơn gốc đến thời điểm thực hiện trả hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-033 | 70 | Áp dụng cho nghiệp vụ Trả hàng theo hóa đơn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-034 | 71 | Kiểm tra thời hạn tại thời điểm xác nhận trả hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-035 | 72 | Khi quá hạn, hiển thị thông báo và không cho hoàn tất phiếu trả. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-036 | 73 | Không tự động hủy hoặc sửa các phiếu trả hàng đã hoàn thành khi thay đổi thiết lập. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-037 | 74 | Trả nhanh và ngoại lệ trả hàng quá hạn để Pending. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-038 | 104 | Giữ công tắc tổng Không cho phép thay đổi thời gian giao dịch. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-039 | 105 | Mặc định bật. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-040 | 106 | Chỉ giữ 7 loại giao dịch như giao diện đề xuất trên. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-041 | 107 | Mặc định khóa thời gian Đặt hàng, Hóa đơn và Trả hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-042 | 108 | Nhập hàng, Trả hàng nhập, Kiểm kho và Sổ quỹ mặc định không chọn khóa; việc sửa thời gian vẫn tuân thủ quy tắc riêng của từng module. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-043 | 109 | Bỏ Đặt hàng nhập, Chuyển hàng, Xuất hủy, Sản xuất, Xuất dùng nội bộ và Mua dịch vụ khỏi danh sách. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-044 | 110 | Khi một loại giao dịch bị khóa, trường thời gian giao dịch tương ứng không được chỉnh sửa thủ công. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-045 | 111 | Khi không bị khóa, chỉ người có quyền phù hợp mới được chỉnh sửa tại những trạng thái được phép. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-046 | 112 | Tắt công tắc tổng không đồng nghĩa với việc được sửa mọi chứng từ đã hoàn thành. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-047 | 113 | Không cho phép sửa thời gian tạo bản ghi gốc; phân biệt thời gian tạo và thời gian nghiệp vụ. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-048 | 114 | Không cho phép thay đổi thời gian giao dịch nếu vi phạm quy tắc khóa sổ hoặc tính toàn vẹn dữ liệu. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-049 | 115 | Thiết lập không tự động thay đổi ngày giờ của các giao dịch trong quá khứ. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-050 | 118 | Giữ mục Quản lý thu khác. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-051 | 119 | Mặc định tắt chức năng tạo loại thu khác. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-052 | 120 | Khi bật lần đầu, hiển thị popup lưu ý như ảnh 3. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-053 | 121 | Giữ danh sách loại thu khác dùng chung toàn cửa hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-054 | 122 | Mã loại thu tự động sinh hoặc nhập thủ công nếu hợp lệ và không trùng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-055 | 123 | Tên loại thu là trường bắt buộc. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-056 | 124 | Cho phép thiết lập giá trị theo VND. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-057 | 125 | Cho phép thiết lập giá trị theo phần trăm; cơ sở tính phần trăm để Pending. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-058 | 126 | Giữ tùy chọn Tự động áp dụng khi bán hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-059 | 127 | Giữ tùy chọn Hoàn lại khi trả hàng; mặc định không chọn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-060 | 128 | Loại bỏ tab Phạm vi áp dụng vì chỉ có một chi nhánh. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-061 | 129 | Khoản thu hộ bên thứ ba không tính vào doanh thu bán hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-062 | 130 | Phân biệt khoản thu hộ, tiền hàng COD và chi phí vận chuyển thực tế. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-063 | 131 | Khoản tiền đã thực thu chỉ ghi nhận một lần trong Sổ quỹ, tránh ghi nhận trùng khi đối chiếu với hóa đơn và vận đơn. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-064 | 132 | Các quy tắc tự động áp dụng, hoàn trả một phần, sửa/xóa loại thu và ảnh hưởng đến hóa đơn cũ để Pending trước khi kích hoạt đầy đủ. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-065 | 140 | Mặc định sử dụng mã tăng dần theo thứ tự tạo giao dịch. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-066 | 141 | Hóa đơn, Đặt hàng và Trả hàng có bộ đếm riêng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-067 | 142 | Giữ nguyên tiền tố mã giao dịch đã thống nhất tại từng module. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-068 | 143 | Hóa đơn sử dụng dạng HD000001. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-069 | 144 | Đặt hàng sử dụng dạng DH000001. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-070 | 145 | Trả hàng sử dụng dạng TH000001. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-071 | 146 | Mã tự động tăng khi chứng từ mới được lưu thành công. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-072 | 147 | Không tái sử dụng mã của chứng từ đã hủy. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-073 | 148 | Không tự động đặt lại bộ đếm khi sang tháng hoặc năm mới. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-074 | 149 | Không giới hạn hệ thống ở đúng 6 chữ số khi bộ đếm vượt ngưỡng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-075 | 150 | Đảm bảo không trùng mã khi nhiều nhân viên tạo giao dịch đồng thời. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-076 | 151 | Không thay đổi mã lịch sử khi cập nhật thiết lập. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-077 | 152 | Không thay đổi các quy tắc sinh mã của Nhập hàng, Trả hàng nhập, Kiểm kho và Sổ quỹ đã chốt riêng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-078 | 153 | Nếu chỉ hỗ trợ một phương thức sinh mã, trang thiết lập hiển thị quy tắc hiện hành ở chế độ chỉ đọc, không cần nút Chỉnh sửa. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-079 | 155 | Loại bỏ toàn bộ thiết lập hóa đơn điện tử. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-080 | 156 | Loại bỏ Thiết lập kết ca làm việc. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-081 | 157 | Không bổ sung chấm công, bàn giao ca hoặc tính lương nhân viên. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-082 | 158 | Không bổ sung kết nối đối tác giao hàng. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-083 | 159 | Không bổ sung lại chức năng Kênh bán. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-084 | 160 | Các thiết lập liên quan đến tồn kho và thời gian giao dịch tại trang Thiết lập Hàng hóa phải dẫn đến cùng một nguồn cấu hình. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-ORD-085 | 161 | Thay đổi thiết lập không được tự ý tính lại tồn kho, giá vốn, doanh thu, công nợ hoặc số dư quỹ trong quá khứ. | [SCR-SET-ORDER-001](../../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-001 | 66 | Chỉ chủ shop được truy cập và thay đổi Thiết lập Khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-002 | 67 | Nút bánh răng tại trang Khách hàng điều hướng trực tiếp đến Thiết lập Khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-003 | 68 | Bỏ quản lý khách hàng theo chi nhánh. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-004 | 69 | Bỏ quản lý khách hàng theo người phụ trách. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-005 | 70 | Bỏ chức năng khách hàng đồng thời là nhà cung cấp. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-006 | 71 | Khách hàng và nhà cung cấp sử dụng hai hồ sơ và hai hệ thống công nợ độc lập. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-007 | 72 | Bỏ toàn bộ chức năng nhóm khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-008 | 73 | Bỏ tích điểm thành viên. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-009 | 74 | Bỏ hệ thống khuyến mại tự động. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-010 | 75 | Bỏ Voucher. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-011 | 76 | Bỏ Coupon. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-012 | 77 | Bỏ mục Chăm sóc khách hàng nếu không còn chức năng nào bên trong. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-013 | 78 | Giữ bảng giá Ưu đãi và giảm giá hóa đơn theo baseline trước đó. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-014 | 79 | Bỏ điều kiện áp dụng bảng giá theo nhóm khách hàng trong Thiết lập giá để đồng bộ với phạm vi hiện tại. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-015 | 83 | Tên khách hàng luôn bắt buộc. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-016 | 84 | Không cho phép tắt thiết lập bắt buộc của tên khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-017 | 85 | Cho phép bật/tắt bắt buộc nhập số điện thoại. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-018 | 86 | Cho phép bật/tắt bắt buộc nhập email. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-019 | 87 | Cho phép bật/tắt bắt buộc nhập giới tính. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-020 | 88 | Cho phép bật/tắt bắt buộc nhập ngày sinh. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-021 | 89 | Cho phép bật/tắt bắt buộc nhập địa chỉ. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-022 | 90 | Cho phép bật/tắt bắt buộc nhập Facebook. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-023 | 91 | Mặc định chỉ tên khách hàng là bắt buộc, giống ảnh tham chiếu. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-024 | 92 | Không hiển thị thiết lập bắt buộc cho nhóm khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-025 | 93 | Khi số điện thoại bắt buộc, chỉ yêu cầu Điện thoại 1; Điện thoại 2 vẫn tùy chọn. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-026 | 94 | Khi địa chỉ bắt buộc, yêu cầu địa chỉ chính, tỉnh/thành phố và phường/xã hợp lệ. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-027 | 95 | Các trường tùy chọn nếu được nhập vẫn phải đáp ứng quy tắc kiểm tra dữ liệu tương ứng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-028 | 96 | Không coi chuỗi rỗng hoặc toàn dấu cách là dữ liệu hợp lệ. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-029 | 97 | Không bắt buộc ảnh đại diện, ghi chú và thông tin xuất hóa đơn thông qua trang thiết lập này. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-030 | 98 | Không tự động điền dữ liệu giả vào những trường bắt buộc còn thiếu. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-031 | 102 | Áp dụng khi tạo khách hàng tại trang Khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-032 | 103 | Áp dụng khi tạo khách hàng từ màn hình Bán nhanh. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-033 | 104 | Áp dụng khi tạo khách hàng từ màn hình Bán thường. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-034 | 105 | Áp dụng khi tạo khách hàng từ màn hình Bán giao hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-035 | 106 | Áp dụng khi tạo khách hàng từ màn hình Đặt hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-036 | 107 | Áp dụng tại các popup tạo khách hàng thuộc module khác. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-037 | 108 | Áp dụng khi Import file khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-038 | 109 | Tất cả màn hình sử dụng chung quy tắc validation, không xây dựng các bộ quy tắc độc lập. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-039 | 110 | Khi thay đổi trường bắt buộc, không tự động sửa dữ liệu khách hàng cũ. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-040 | 111 | Khách hàng cũ thiếu thông tin vẫn được sử dụng trong giao dịch. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-041 | 112 | Khi chỉnh sửa hồ sơ khách hàng cũ, yêu cầu bổ sung những thông tin đang được thiết lập bắt buộc trước khi lưu. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-042 | 113 | Khách lẻ không chịu ảnh hưởng bởi thiết lập thông tin bắt buộc của hồ sơ khách hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-043 | 114 | Thông tin người nhận hàng trên vận đơn vẫn tuân theo quy tắc giao hàng riêng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-044 | 115 | Không áp dụng thiết lập này cho nhà cung cấp, nhân viên hoặc người nộp/nhận trong Sổ quỹ thuộc loại Khác. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-045 | 120 | Giữ chức năng cảnh báo công nợ khách hàng trong phạm vi thiết kế. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-046 | 121 | Mặc định tắt chức năng này. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-047 | 122 | Dự kiến hỗ trợ cảnh báo khi công nợ vượt hạn mức. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-048 | 123 | Dự kiến hỗ trợ cảnh báo khi công nợ quá hạn thanh toán. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-049 | 124 | Sử dụng dữ liệu công nợ từ module Khách hàng, không tạo hệ thống công nợ riêng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-050 | 125 | Cảnh báo không tự động thay đổi công nợ hoặc tạo phiếu thu. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-051 | 126 | Đề xuất chỉ cảnh báo, không tự động chặn giao dịch bán hàng. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-052 | 127 | Không coi số dư âm do khách hàng trả thừa tiền là khoản nợ vượt hạn mức. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-053 | 128 | Chi tiết hạn mức, thời hạn thanh toán và phạm vi áp dụng để Pending. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-054 | 129 | Giao diện sau khi bật cảnh báo và logic xử lý cụ thể để Pending cho đến khi hoàn thành đặc tả. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-055 | 133 | Thiết lập có phạm vi toàn cửa hàng, không phân theo tài khoản. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-056 | 134 | Các công tắc đã được triển khai lưu ngay sau khi thay đổi thành công. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-057 | 135 | Hiển thị thông báo khi lưu thiết lập thành công hoặc thất bại. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-058 | 136 | Nếu lưu thất bại, khôi phục trạng thái công tắc trước đó. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-059 | 137 | Thiết lập được lưu tại máy chủ, không chỉ lưu trong trình duyệt. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-060 | 138 | Thiết lập thông tin bắt buộc được kiểm tra tại cả Frontend và Backend. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-061 | 139 | Backend kiểm tra quyền chủ shop khi cập nhật thiết lập. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-062 | 140 | Nhân viên không thể thay đổi thiết lập bằng cách gọi API trực tiếp. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-063 | 141 | Ghi lịch sử thao tác gồm người thay đổi, thời gian, giá trị cũ và giá trị mới. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-064 | 142 | Không làm thay đổi dữ liệu lịch sử bán hàng, trả hàng và thanh toán khi cập nhật thiết lập. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-065 | 143 | Không làm thay đổi tồn kho, giá vốn, doanh thu hoặc số dư quỹ. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CUS-066 | 144 | Các chức năng Pending không được bật để sử dụng thực tế khi chưa hoàn thiện. | [SCR-SETTINGS-CUSTOMER-001](../../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md); AC/TC từng câu chưa ánh xạ |


### Sổ quỹ — EXACT v1.7

Nguồn: [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/so-quy-source.txt). Dòng nguồn tính theo TXT.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
|---|---:|---|---|
| IDX-CASH-001 | 76 | Chỉ chủ shop/Admin được truy cập Thiết lập Sổ quỹ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-002 | 77 | Nút bánh răng tại trang Sổ quỹ mở trực tiếp Thiết lập → Sổ quỹ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-003 | 78 | Nhân viên không có quyền thiết lập thì không hiển thị nút bánh răng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-004 | 79 | Kiểm tra quyền truy cập ở cả frontend và backend. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-005 | 80 | Giữ chức năng quản lý nhiều tài khoản ngân hàng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-006 | 81 | Bỏ hoàn toàn tab Ví điện tử. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-007 | 82 | Bỏ tab Phạm vi áp dụng và cột Phạm vi áp dụng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-008 | 83 | Tất cả tài khoản ngân hàng được quản lý trong phạm vi cửa hàng duy nhất. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-009 | 87 | Hiển thị tiêu đề Quản lý tài khoản thu chi. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-010 | 88 | Hiển thị tổng số tài khoản ngân hàng đã đăng ký. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-011 | 89 | Giữ nút + Thêm tài khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-012 | 90 | Danh sách gồm 6 cột: Số tài khoản, Ngân hàng, Chủ tài khoản, Ghi chú, Trạng thái, Thao tác. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-013 | 91 | Mỗi tài khoản ngân hàng là một dòng riêng biệt. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-014 | 92 | Sắp xếp mặc định theo thời gian tạo mới nhất. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-015 | 93 | Có hai trạng thái: Đang hoạt động và Ngừng hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-016 | 94 | Khi chưa có tài khoản, hiển thị “Chưa thêm tài khoản ngân hàng”. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-017 | 95 | Không hiển thị số dư thực tế tại ngân hàng trên trang này; số dư theo hệ thống được xem tại Sổ quỹ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-018 | 118 | Nhấn + Thêm tài khoản mở popup. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-019 | 119 | Số tài khoản là trường bắt buộc. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-020 | 120 | Lưu số tài khoản dưới dạng chuỗi để giữ số 0 ở đầu. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-021 | 121 | Không sử dụng trường kiểu số có dấu tăng giảm. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-022 | 122 | Ngân hàng là trường bắt buộc. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-023 | 123 | Danh sách ngân hàng sử dụng dropdown có tìm kiếm. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-024 | 124 | Danh mục ngân hàng được quản lý tập trung trong hệ thống. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-025 | 125 | Tên chủ tài khoản là trường bắt buộc. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-026 | 126 | Ghi chú không bắt buộc. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-027 | 127 | Cho phép đăng ký nhiều tài khoản thuộc cùng một ngân hàng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-028 | 128 | Không cho phép trùng cặp ngân hàng và số tài khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-029 | 129 | Không yêu cầu mật khẩu ngân hàng, OTP, PIN hoặc thông tin đăng nhập ngân hàng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-030 | 130 | Không tự động xác minh tên chủ tài khoản thông qua ngân hàng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-031 | 131 | Tài khoản mới mặc định Đang hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-032 | 132 | Lưu thành công thì đóng popup, cập nhật danh sách và thông báo thành công. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-033 | 136 | Có thao tác Chỉnh sửa tài khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-034 | 137 | Sử dụng lại form thêm tài khoản khi chỉnh sửa. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-035 | 138 | Nếu tài khoản chưa phát sinh giao dịch, cho phép chỉnh sửa toàn bộ thông tin. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-036 | 139 | Nếu đã phát sinh giao dịch, không cho sửa ngân hàng và số tài khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-037 | 140 | Cho phép sửa tên chủ tài khoản và ghi chú. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-038 | 141 | Khi muốn thay đổi số tài khoản đã phát sinh giao dịch, phải tạo tài khoản mới. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-039 | 142 | Có thao tác Ngừng hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-040 | 143 | Hiển thị popup xác nhận trước khi ngừng hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-041 | 144 | Tài khoản ngừng hoạt động không xuất hiện trong danh sách chọn tài khoản của giao dịch mới. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-042 | 145 | Tài khoản ngừng hoạt động vẫn xuất hiện trong lịch sử, báo cáo và bộ lọc Sổ quỹ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-043 | 146 | Không cho ngừng hoạt động khi tài khoản còn số dư theo sổ khác 0 hoặc giao dịch đang chờ xử lý liên quan. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-044 | 147 | Cho phép kích hoạt lại tài khoản đã ngừng hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-045 | 148 | Chỉ được xóa tài khoản chưa từng được tham chiếu bởi giao dịch, chưa có số dư đầu kỳ và không có nghiệp vụ liên quan. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-046 | 187 | Tất cả module sử dụng chung một danh mục tài khoản ngân hàng. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-047 | 188 | Không lưu danh mục ngân hàng riêng tại từng module. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-048 | 189 | Khi chọn Chuyển khoản, hiển thị danh sách tài khoản ngân hàng đang hoạt động. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-049 | 190 | Đề xuất bắt buộc chọn tài khoản khi xác nhận một khoản thu hoặc chi bằng chuyển khoản mới. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-050 | 191 | Nếu chưa có tài khoản, hiển thị thông báo và hướng dẫn thiết lập. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-051 | 192 | Nút + Thêm tài khoản tại POS chỉ cho phép chủ shop/Admin thực hiện. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-052 | 193 | Tài khoản được tạo thành công sẽ có thể chọn ngay trong các giao dịch mới. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-053 | 194 | Tạo tài khoản ngân hàng không đồng nghĩa với phát sinh phiếu thu hoặc phiếu chi. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-054 | 195 | Số dư theo sổ của tài khoản mới mặc định bằng 0. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-055 | 196 | Nếu có số dư đầu kỳ, ghi nhận thông qua nghiệp vụ số dư đầu kỳ đã quy định trong baseline Sổ quỹ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-056 | 197 | Mỗi tài khoản ngân hàng có số dư theo sổ độc lập. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-057 | 198 | Tổng quỹ tổng hợp quỹ tiền mặt và toàn bộ số dư tài khoản ngân hàng, kể cả tài khoản ngừng hoạt động nếu có dữ liệu số dư. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-058 | 202 | Tạo, sửa hoặc ngừng hoạt động tài khoản không làm thay đổi tồn kho. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-059 | 203 | Không ảnh hưởng đến giá vốn hàng hóa. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-060 | 204 | Không tự động làm thay đổi doanh thu, lợi nhuận hoặc công nợ. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-061 | 205 | Không thay đổi thông tin tài khoản đã được lưu trên chứng từ lịch sử. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-062 | 206 | Không tự động chuyển các giao dịch cũ sang tài khoản mới. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-063 | 207 | Chuyển khoản được xác nhận thủ công theo quy trình thanh toán đã duyệt. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-064 | 208 | Không tự động hoàn thành hóa đơn khi khách chuyển khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-065 | 209 | Ghi lịch sử thao tác khi tạo, sửa, ngừng hoạt động, kích hoạt lại và xóa tài khoản. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-066 | 210 | Lịch sử thao tác lưu người thực hiện, thời gian, dữ liệu trước và sau. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-067 | 211 | Kiểm tra trùng tài khoản tại backend và chống tạo trùng khi nhấn Lưu nhiều lần. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CASH-068 | 212 | Nếu lưu thất bại, giữ nguyên dữ liệu đã nhập để người dùng sửa hoặc thử lại. | [SCR-SETTINGS-CASH-001](../../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md); AC/TC từng câu chưa ánh xạ |


### Giao hàng — EXACT v1.7

Nguồn: [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/giao-hang-source.txt). Dòng nguồn tính theo TXT.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
|---|---:|---|---|
| IDX-DEL-001 | 63 | Giữ trang Thiết lập → Giao hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-002 | 64 | Chỉ chủ shop được truy cập và thay đổi thiết lập. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-003 | 65 | Giữ bố cục chung của module Thiết lập. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-004 | 66 | Nút cài đặt tại những trang giao hàng liên quan điều hướng đến trang này. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-005 | 67 | Giữ chức năng Quản lý giao hàng luôn bật, không cho phép tắt. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-006 | 68 | Giữ nút Xem chi tiết để mở popup thiết lập. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-007 | 69 | Không tích hợp cổng vận chuyển bên ngoài. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-008 | 70 | Không quản lý cấu hình theo chi nhánh. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-009 | 71 | Loại bỏ các đường dẫn hướng dẫn, quảng cáo và dịch vụ riêng của KiotViet. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-010 | 75 | Giữ checkbox mặc định chọn Bán giao hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-011 | 76 | Giá trị mặc định ban đầu là tắt. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-012 | 77 | Khi bật, thao tác tạo hóa đơn thông thường sẽ ưu tiên chế độ Bán giao hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-013 | 78 | Áp dụng tương tự khi tạo phiếu đặt hàng mới. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-014 | 79 | Nhân viên vẫn có thể chuyển sang Bán nhanh hoặc Bán thường nếu nghiệp vụ cho phép. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-015 | 80 | Không ghi đè chế độ khi người dùng đã chủ động chọn một chế độ bán hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-016 | 81 | Thiết lập chỉ ảnh hưởng giao dịch mới. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-017 | 82 | Không thay đổi các tab giao dịch đang mở. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-018 | 83 | Không ảnh hưởng đến hóa đơn và phiếu đặt hàng đã lưu. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-019 | 84 | Việc chọn Bán giao hàng cho phiếu đặt hàng không làm giữ hàng hoặc trừ tồn kho. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-020 | 88 | Bỏ kích hoạt Cổng vận chuyển KiotViet. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-021 | 89 | Bỏ thông tin đăng ký người gửi cho cổng vận chuyển. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-022 | 90 | Bỏ số điện thoại nhận OTP vận chuyển. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-023 | 91 | Bỏ email nhận thông tin vận chuyển từ cổng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-024 | 92 | Bỏ yêu cầu thanh toán đối soát qua KiotViet. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-025 | 93 | Bỏ yêu cầu xuất hóa đơn điện tử qua KiotViet. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-026 | 94 | Không yêu cầu đăng ký hoặc xác thực tài khoản hãng vận chuyển. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-027 | 95 | Giữ nguyên quản lý COD và phí vận chuyển thủ công theo baseline. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-028 | 116 | Bắt buộc xác nhận thực nhận hàng chuyển hoàn. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-029 | 117 | Không cho chủ shop tắt cơ chế xác nhận thực nhận. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-030 | 118 | Thay đổi trạng thái giao hàng không tự động cộng lại tồn kho nếu chưa thực nhận hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-031 | 119 | Chỉ hoàn tồn đối với hàng đã thực sự xuất kho trước đó. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-032 | 120 | Hỗ trợ ghi nhận số lượng thực nhận theo từng SKU. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-033 | 121 | Không hoàn tồn vượt số lượng đã xuất và chưa được hoàn. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-034 | 122 | Hàng mất hoặc hư hỏng không được tự động cộng vào tồn khả dụng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-035 | 123 | Không tự động hoàn tiền chỉ vì đơn chuyển hoàn. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-036 | 124 | Không tự động xác nhận đã thu COD khi giao thành công. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-037 | 125 | Không tạo trùng giao dịch hoàn tồn khi xác nhận nhiều lần. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-038 | 126 | Đồng bộ dữ liệu liên quan giữa Hóa đơn, Vận đơn, Quản lý giao hàng và Kho. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-039 | 127 | Tái sử dụng nghiệp vụ xuất kho, hoàn kho đã đặc tả, không xây dựng cơ chế riêng tại trang Thiết lập. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-040 | 131 | Thiết lập áp dụng chung cho toàn bộ cửa hàng. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-041 | 132 | Lưu cấu hình tại backend, không chỉ lưu trên trình duyệt. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-042 | 133 | Nút Lưu xác nhận các thay đổi. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-043 | 134 | Nút Bỏ qua và dấu X không lưu thay đổi. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-044 | 135 | Cảnh báo nếu đóng popup khi có thay đổi chưa lưu. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-045 | 136 | Hiển thị thông báo khi lưu thành công hoặc thất bại. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-046 | 137 | Chặn thao tác lưu liên tục gây trùng yêu cầu. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-047 | 138 | Kiểm tra quyền thay đổi thiết lập tại backend. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-048 | 139 | Nhân viên không được thay đổi cấu hình thông qua API. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-049 | 140 | Ghi lịch sử thao tác gồm người thực hiện, thời gian, giá trị trước và sau. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-050 | 141 | Thay đổi thiết lập không tự tạo giao dịch kho, sổ quỹ, hóa đơn hoặc vận đơn. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-051 | 142 | Khi tải cấu hình thất bại, không tự ý ghi đè bằng giá trị mặc định. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-DEL-052 | 143 | Các quy trình nghiệp vụ chi tiết chưa được xác nhận tiếp tục để Pending. | [SCR-SETTINGS-DELIVERY-001](../../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md); AC/TC từng câu chưa ánh xạ |


### Thông tin cửa hàng — EXACT v1.7

Nguồn: [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.7/thong-tin-cua-hang-source.txt). Dòng nguồn tính theo TXT.

| Chỉ mục | Dòng nguồn | Nội dung nguồn | Nhóm kiểm thử |
|---|---:|---|---|
| IDX-STORE-001 | 39 | Chỉ chủ shop được truy cập và chỉnh sửa trang này. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-002 | 40 | Hệ thống chỉ có một hồ sơ thông tin cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-003 | 41 | Không có chức năng tạo thêm hoặc xóa cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-004 | 42 | Bỏ trường Hạn sử dụng vì đây là phần mềm riêng của shop. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-005 | 43 | Giữ địa chỉ truy cập dưới dạng chỉ đọc, lấy từ cấu hình triển khai hệ thống. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-006 | 44 | Quốc gia mặc định và cố định là Việt Nam. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-007 | 45 | Tên cửa hàng khởi tạo mặc định là Mya Cosmetics. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-008 | 46 | Giữ bố cục tổng quan và popup Chỉnh sửa tương tự ảnh tham chiếu. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-009 | 50 | Tên cửa hàng là trường bắt buộc. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-010 | 51 | Tên cửa hàng tối đa 150 ký tự. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-011 | 52 | Tự động loại bỏ khoảng trắng thừa ở đầu và cuối. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-012 | 53 | Không chấp nhận tên chỉ chứa khoảng trắng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-013 | 54 | Số điện thoại không bắt buộc khi lưu hồ sơ cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-014 | 55 | Số điện thoại hỗ trợ định dạng 0 và +84, kiểm tra hợp lệ khi nhập. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-015 | 56 | Không yêu cầu xác thực OTP khi thay đổi số điện thoại liên hệ. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-016 | 57 | Số điện thoại cửa hàng độc lập với số điện thoại đăng nhập của chủ shop. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-017 | 58 | Thay đổi tên cửa hàng không làm thay đổi tên tài khoản hoặc đường dẫn truy cập. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-018 | 59 | Trường chưa có dữ liệu hiển thị chữ “Chưa có”. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-019 | 63 | Cho phép tải lên một logo đại diện của cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-020 | 64 | Dung lượng tối đa 2MB như ảnh tham chiếu. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-021 | 65 | Hỗ trợ định dạng JPG, JPEG, PNG và WebP. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-022 | 66 | Kiểm tra định dạng và dung lượng ở cả Frontend và Backend. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-023 | 67 | Hiển thị ảnh xem trước trước khi xác nhận thay đổi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-024 | 68 | Giữ nguyên tỷ lệ ảnh, không kéo giãn logo. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-025 | 69 | Cho phép thay thế logo hiện tại. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-026 | 70 | Cho phép xóa logo và trở về ảnh đại diện mặc định của hệ thống. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-027 | 71 | Nếu tải ảnh thất bại thì giữ nguyên logo cũ. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-028 | 72 | Không sử dụng logo KiotViet làm ảnh mặc định. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-029 | 76 | Giữ trường địa chỉ chi tiết. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-030 | 77 | Địa chỉ chi tiết tối đa 500 ký tự. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-031 | 78 | Giữ dropdown Tỉnh/Thành phố. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-032 | 79 | Giữ dropdown Phường/Xã. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-033 | 80 | Danh sách Phường/Xã phụ thuộc Tỉnh/Thành phố đã chọn. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-034 | 81 | Cho phép tìm kiếm địa danh có dấu và không dấu. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-035 | 82 | Khi đổi Tỉnh/Thành phố, tự xóa Phường/Xã không còn phù hợp. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-036 | 83 | Dùng chung nguồn danh mục địa giới hành chính với Khách hàng, Nhà cung cấp và Vận đơn. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-037 | 84 | Cho phép lưu hồ sơ khi chưa có địa chỉ; kiểm tra riêng các trường bắt buộc khi thực hiện nghiệp vụ giao hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-038 | 85 | Không tích hợp bản đồ, GPS hoặc xác định vị trí tự động. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-039 | 89 | Nhấn Chỉnh sửa mở popup như ảnh 2. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-040 | 90 | Tự động điền thông tin hiện tại của cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-041 | 91 | Nút Lưu chỉ khả dụng khi dữ liệu hợp lệ và có thay đổi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-042 | 92 | Nút Bỏ qua không lưu dữ liệu. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-043 | 93 | Khi đóng popup có thay đổi chưa lưu, hiển thị xác nhận. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-044 | 94 | Sau khi lưu thành công, đóng popup và cập nhật giao diện ngay. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-045 | 95 | Nếu lưu thất bại, giữ nguyên nội dung đang nhập để người dùng thử lại. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-046 | 96 | Chặn việc gửi yêu cầu lưu nhiều lần liên tiếp. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-047 | 100 | Thông tin cửa hàng là nguồn dữ liệu tập trung dùng chung toàn hệ thống. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-048 | 101 | Logo được cung cấp cho module Mẫu in. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-049 | 102 | Tên cửa hàng được cung cấp cho mẫu in hóa đơn bán hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-050 | 103 | Tên, điện thoại và địa chỉ được cung cấp cho mẫu in phiếu nhập hàng, trả hàng và trả hàng nhập. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-051 | 104 | Thông tin cửa hàng được cung cấp cho mẫu in phiếu thu, phiếu chi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-052 | 105 | Tên cửa hàng được cung cấp cho tiêu đề các báo cáo. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-053 | 106 | Thông tin cửa hàng được dùng làm thông tin người gửi mặc định khi tạo giao hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-054 | 107 | Thay đổi thông tin không làm thay đổi dữ liệu người gửi đã lưu trong vận đơn cũ. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-055 | 108 | Thay đổi thông tin không ảnh hưởng tồn kho, giá vốn, công nợ, doanh thu hoặc giá trị giao dịch lịch sử. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-056 | 109 | Không tự động đồng bộ sang website bán hàng Mya Cosmetics khi chưa có đặc tả tích hợp riêng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-057 | 113 | Backend kiểm tra quyền chủ shop, không chỉ ẩn nút trên giao diện. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-058 | 114 | Nhân viên được sử dụng thông tin cửa hàng trong các nghiệp vụ mà họ có quyền thực hiện. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-059 | 115 | Ghi lịch sử mỗi lần cập nhật thông tin cửa hàng. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-060 | 116 | Lưu giá trị trước và sau khi thay đổi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-061 | 117 | Lưu người thực hiện và thời gian thay đổi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-062 | 118 | Ghi lịch sử tải lên, thay thế và xóa logo. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-063 | 119 | Không ghi lịch sử thay đổi nếu dữ liệu không thực sự thay đổi. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-STORE-064 | 120 | Nếu hai phiên chỉnh sửa cùng lúc, cảnh báo khi dữ liệu đã được cập nhật bởi phiên khác để tránh ghi đè. | [SCR-SETTINGS-STORE-001](../../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md); AC/TC từng câu chưa ánh xạ |

### Quản lý tiền tệ — EXACT v1.8

Nguồn: [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-tien-te-source.txt).

| Mã truy vết (không phải FT) | Dòng TXT | Nguyên văn | Nguồn spec / test |
|---|---:|---|---|
| IDX-CURRENCY-001 | 63 | Chỉ chủ shop được truy cập trang thiết lập này. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-002 | 64 | Chỉ sử dụng Đồng Việt Nam (VND). | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-003 | 65 | Tiền tệ mặc định được khởi tạo khi tạo hệ thống. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-004 | 66 | Không cho phép thay đổi tiền tệ mặc định. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-005 | 67 | Bỏ dropdown lựa chọn các loại tiền tệ khác. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-006 | 68 | Bỏ chức năng Thêm ngoại tệ. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-007 | 69 | Bỏ chức năng cập nhật tỷ giá. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-008 | 70 | Không tích hợp API tỷ giá ngoại tệ. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-009 | 71 | Không hỗ trợ thanh toán bằng ngoại tệ trong phiên bản hiện tại. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-010 | 72 | Không làm lịch sử thay đổi tỷ giá riêng. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-011 | 76 | Cho phép thiết lập số chữ số thập phân tối đa từ 0 đến 4 khi hiển thị giá. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-012 | 77 | Mặc định hiển thị 0 chữ số thập phân. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-013 | 78 | Sử dụng định dạng tiền tệ Việt Nam. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-014 | 79 | Sử dụng dấu chấm để phân cách hàng nghìn, ví dụ 150.000. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-015 | 80 | Sử dụng dấu phẩy để phân cách phần thập phân, ví dụ 150.000,25. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-016 | 81 | Sử dụng ký hiệu ₫ hoặc VND tùy vị trí hiển thị. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-017 | 82 | Trong bảng dữ liệu có tiêu đề đơn vị tiền tệ thì không cần lặp ký hiệu trên từng ô. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-018 | 83 | Các giá trị âm hiển thị dấu trừ phía trước. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-019 | 84 | Giá trị bằng 0 hiển thị là 0. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-020 | 85 | Không hiển thị các chữ số 0 thập phân dư thừa. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-021 | 86 | Có ví dụ xem trước khi thay đổi định dạng. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-022 | 87 | Không sử dụng cách viết rút gọn như 150k hoặc 1,5tr trong chứng từ; chỉ sử dụng trên trục biểu đồ khi cần. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-023 | 92 | Backend sử dụng kiểu Decimal hoặc Numeric cho dữ liệu tiền tệ. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-024 | 93 | Không sử dụng Float hoặc Double để lưu trữ và tính toán tiền trực tiếp. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-025 | 94 | Giá bán thực tế và giá bán trong bảng giá sử dụng VND nguyên. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-026 | 95 | Giá vốn trung bình được phép có phần thập phân trong dữ liệu nội bộ. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-027 | 96 | Giá vốn nội bộ lưu tối thiểu 6 chữ số thập phân; độ chính xác cuối cùng xác định trong đặc tả kỹ thuật. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-028 | 97 | Không làm tròn giá vốn nội bộ chỉ vì giao diện đang hiển thị 0 chữ số thập phân. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-029 | 98 | Giá trị thực thu, thực chi, công nợ và thanh toán được làm tròn đến 1 VND. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-030 | 99 | Làm tròn tiền tại điểm xác định trong từng nghiệp vụ theo quy tắc thống nhất, không làm tròn lặp lại tùy tiện. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-031 | 100 | Làm tròn thông thường theo nguyên tắc HALF_UP; ví dụ 100,5 thành 101. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-032 | 101 | Khi phân bổ giảm giá hóa đơn, tổng giá trị phân bổ phải bằng chính xác tổng giảm giá ban đầu. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-033 | 102 | Phần chênh lệch do làm tròn khi phân bổ phải được xử lý theo quy tắc cố định, có thể tái lập. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-034 | 103 | Không sử dụng giá vốn đã làm tròn trên giao diện để tính lại lợi nhuận. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-035 | 104 | Thay đổi định dạng hiển thị không làm thay đổi giá trị tiền đã lưu trong cơ sở dữ liệu. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-036 | 105 | Không tự động tính lại giá vốn, công nợ, doanh thu hoặc hóa đơn lịch sử khi đổi định dạng. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-037 | 109 | Áp dụng định dạng chung cho giá bán và giá vốn tại Hàng hóa. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-038 | 110 | Áp dụng cho Thiết lập giá. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-039 | 111 | Áp dụng cho giá trị chênh lệch tại Kiểm kho. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-040 | 112 | Áp dụng cho Nhập hàng và Trả hàng nhập. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-041 | 113 | Áp dụng cho Đặt hàng, Hóa đơn và Trả hàng. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-042 | 114 | Áp dụng cho tiền COD và phí vận chuyển. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-043 | 115 | Áp dụng cho công nợ khách hàng và nhà cung cấp. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-044 | 116 | Áp dụng cho Sổ quỹ, phiếu thu và phiếu chi. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-045 | 117 | Áp dụng cho trang Tổng quan và các Báo cáo. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-046 | 118 | Áp dụng cho Mẫu in, nhưng số tiền thanh toán thực tế vẫn là VND nguyên. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-047 | 119 | File Excel xuất ra lưu giá trị tiền dưới dạng số, không phải chuỗi văn bản. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-048 | 120 | Không áp dụng thiết lập tiền tệ cho số lượng hàng hóa, tỷ lệ phần trăm hoặc hệ số quy đổi đơn vị tính. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-049 | 124 | Thông tin thiết lập tiền tệ được lưu tập trung ở cấp cửa hàng. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-050 | 125 | Tất cả nhân viên sử dụng chung một cấu hình tiền tệ. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-051 | 126 | Không cho phép mỗi nhân viên tự thiết lập định dạng khác nhau. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-052 | 127 | Khi thay đổi số chữ số thập phân, hiển thị giá trị xem trước. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-053 | 128 | Có nút Lưu thay đổi, không tự lưu ngay khi chọn. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-054 | 129 | Có nút Bỏ qua để trở về thiết lập hiện tại. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-055 | 130 | Cảnh báo nếu rời trang khi chưa lưu. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-056 | 131 | Sau khi lưu, các màn hình đang mở cập nhật định dạng khi tải lại dữ liệu, không yêu cầu đăng nhập lại. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-057 | 132 | Backend kiểm tra quyền chủ shop khi cập nhật cấu hình. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-058 | 133 | Ghi nhận giá trị trước và sau khi thay đổi vào Lịch sử thao tác. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-059 | 134 | Ghi nhận người thực hiện và thời gian cập nhật. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-CURRENCY-060 | 135 | Nếu lưu thất bại, giữ nguyên thiết lập đang được áp dụng và thông báo lỗi. | [SCR-SETTINGS-CURRENCY-001](../../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md); AC/TC từng câu chưa ánh xạ |

### Quản lý người dùng — EXACT v1.8

Nguồn: [TXT gốc](../../01-reference-analysis/thiet-lap/recovered-v1.8/quan-ly-nguoi-dung-source.txt).

| Mã truy vết (không phải FT) | Dòng TXT | Nguyên văn | Nguồn spec / test |
|---|---:|---|---|
| IDX-USER-001 | 64 | Chỉ chủ shop/Admin được truy cập trang Quản lý người dùng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-002 | 65 | Sử dụng chung dữ liệu nhân viên với module Nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-003 | 66 | Một nhân viên có thể chưa có tài khoản đăng nhập. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-004 | 67 | Một nhân viên có tối đa một tài khoản đăng nhập. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-005 | 68 | Mỗi tài khoản Staff phải liên kết với một hồ sơ nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-006 | 69 | Sử dụng ID nội bộ bất biến để liên kết dữ liệu, không sử dụng tên đăng nhập làm khóa liên kết. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-007 | 70 | Không quản lý tài khoản theo chi nhánh. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-008 | 71 | Không sử dụng chung tài khoản giữa nhiều nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-009 | 72 | Không tạo hệ thống xác thực riêng cho từng module. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-010 | 74 | Mặc định mở tab Tài khoản người dùng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-011 | 75 | Hiển thị 5 cột mặc định: Tên hiển thị, Tên đăng nhập, Điện thoại, Vai trò, Trạng thái. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-012 | 76 | Cho phép hiển thị thêm Email, Sinh nhật, Địa chỉ, Khu vực, Phường/Xã, Ghi chú. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-013 | 77 | Cài đặt cột được lưu theo tài khoản đang sử dụng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-014 | 78 | Luôn phải có ít nhất một cột thông tin được hiển thị. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-015 | 79 | Tài khoản đang đăng nhập có nhãn Tôi. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-016 | 80 | Hiển thị rõ tài khoản Admin và Staff. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-017 | 81 | Sử dụng hai trạng thái tài khoản: Đang hoạt động và Ngừng hoạt động. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-018 | 82 | Chức năng chọn nhiều tài khoản và thao tác hàng loạt để Pending vì chưa có ảnh minh họa. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-019 | 84 | Cho phép tìm kiếm theo tên hiển thị và tên đăng nhập. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-020 | 85 | Tìm kiếm bổ sung theo số điện thoại và email. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-021 | 86 | Tìm kiếm tên tiếng Việt có dấu và không dấu. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-022 | 87 | Bộ lọc vai trò gồm Admin và Staff. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-023 | 88 | Bộ lọc trạng thái gồm Tất cả, Đang hoạt động, Ngừng hoạt động. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-024 | 89 | Mặc định lọc tài khoản đang hoạt động. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-025 | 90 | Nút Đặt lại khôi phục bộ lọc mặc định; nút Đóng chỉ đóng sidebar, không xóa bộ lọc đang áp dụng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-026 | 92 | Giữ nút + Tạo tài khoản. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-027 | 93 | Cho phép chọn một nhân viên đã tồn tại nhưng chưa có tài khoản. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-028 | 94 | Cho phép tạo hồ sơ nhân viên mới đồng thời khi tạo tài khoản, tái sử dụng form và quy tắc của module Nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-029 | 95 | Tên hiển thị lấy từ hồ sơ nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-030 | 96 | Tên đăng nhập là trường bắt buộc. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-031 | 97 | Tên đăng nhập phải duy nhất, không phân biệt chữ hoa và chữ thường khi kiểm tra trùng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-032 | 98 | Mật khẩu và nhập lại mật khẩu là hai trường bắt buộc khi tạo theo luồng mật khẩu do Admin cấp. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-033 | 99 | Hai mật khẩu phải trùng khớp. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-034 | 100 | Cho phép ẩn/hiện mật khẩu khi nhập. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-035 | 101 | Số điện thoại và email không bắt buộc, tuân theo quy tắc hồ sơ nhân viên đã chốt. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-036 | 102 | Sinh nhật, địa chỉ và ghi chú sử dụng chung dữ liệu hồ sơ nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-037 | 103 | Tài khoản mới mặc định mang vai trò Staff. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-038 | 104 | Staff mới mặc định chưa có quyền nghiệp vụ, chỉ có các quyền được Admin cấp. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-039 | 105 | Bắt buộc nhân viên đổi mật khẩu do Admin cấp trong lần đăng nhập đầu tiên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-040 | 107 | Admin được chỉnh sửa thông tin tài khoản nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-041 | 108 | Thay đổi thông tin hồ sơ tại đây phải đồng bộ với module Nhân viên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-042 | 109 | Không hiển thị lại mật khẩu hiện tại dưới bất kỳ hình thức nào. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-043 | 110 | Sử dụng chức năng đặt lại mật khẩu thay vì xem mật khẩu cũ. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-044 | 111 | Cho phép ngừng hoạt động và kích hoạt lại tài khoản Staff. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-045 | 112 | Ngừng tài khoản phải thu hồi các phiên đăng nhập đang tồn tại. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-046 | 113 | Không xóa cứng tài khoản đã phát sinh lịch sử giao dịch. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-047 | 114 | Khi nhân viên nghỉ việc, tài khoản liên kết phải bị vô hiệu hóa; kích hoạt lại hồ sơ không tự động cấp lại quyền đăng nhập. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-048 | 115 | Không cho phép vô hiệu hóa, xóa hoặc hạ quyền Admin hoạt động cuối cùng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-049 | 117 | Giữ tab Quản lý vai trò dưới dạng thông tin về hai vai trò hệ thống. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-050 | 118 | Chỉ sử dụng hai vai trò đăng nhập là Admin và Staff. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-051 | 119 | Admin có toàn quyền quản trị trong phạm vi chức năng đã triển khai. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-052 | 120 | Staff được cấp quyền riêng theo từng tài khoản. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-053 | 121 | Không tạo, sửa, sao chép hoặc xóa vai trò tùy chỉnh. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-054 | 122 | Để Pending cơ chế bổ sung tài khoản Admin khác ngoài chủ shop. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-055 | 123 | Giữ giao diện phân quyền dạng checkbox theo từng nhóm module giống ảnh tham chiếu. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-056 | 124 | Cho phép mở rộng và thu gọn từng nhóm quyền. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-057 | 125 | Checkbox nhóm có ba trạng thái: chưa chọn, chọn một phần và chọn toàn bộ. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-058 | 126 | Chọn toàn bộ chỉ áp dụng cho những quyền hợp lệ trong nhóm, không bao gồm quyền dành riêng cho Admin. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-059 | 127 | Có thanh điều hướng nhanh đến từng nhóm quyền. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-060 | 128 | Có ô tìm kiếm quyền theo tên chức năng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-061 | 130 | Tổng quan: phân quyền riêng cho doanh thu, tồn kho, khách hàng, giá vốn và hoạt động gần đây. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-062 | 131 | Hàng hóa: tách quyền xem, tạo, chỉnh sửa, import, export và các thao tác khác đã được duyệt. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-063 | 132 | Thiết lập giá: tách quyền xem giá, sửa giá bán, tạo bảng giá và cập nhật giá hàng loạt; giữ các giới hạn Admin-only đã chốt. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-064 | 133 | Kiểm kho: tách quyền xem, tạo, lưu nháp, cân bằng kho, hủy phiếu và xuất file. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-065 | 134 | Nhà cung cấp: tách quyền xem, tạo, chỉnh sửa và quản lý trạng thái. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-066 | 135 | Công nợ nhà cung cấp: tách quyền xem, thanh toán và điều chỉnh công nợ. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-067 | 136 | Nhập hàng và Trả hàng nhập: phân quyền riêng theo từng loại chứng từ và hành động. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-068 | 137 | Đặt hàng: tách quyền xem, tạo, chỉnh sửa, xử lý và hủy theo baseline đã chốt. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-069 | 138 | Hóa đơn: tách quyền xem, bán hàng, chỉnh sửa, hủy, in và xuất file. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-070 | 139 | Trả hàng: tách quyền xem, tạo phiếu trả, đổi hàng, xác nhận hoàn tiền và các thao tác đã được duyệt. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-071 | 140 | Vận đơn và Quản lý giao hàng: tách quyền xem, cập nhật trạng thái, in và xuất file. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-072 | 141 | Khách hàng: tách quyền xem, tạo, chỉnh sửa, quản lý địa chỉ và trạng thái. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-073 | 142 | Công nợ khách hàng: tách quyền xem, thanh toán, phân bổ hóa đơn và điều chỉnh công nợ. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-074 | 143 | Sổ quỹ: tách quyền xem, tạo phiếu thu, tạo phiếu chi, chỉnh sửa, hủy, in và xuất file. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-075 | 145 | Phân quyền độc lập cho từng loại trong 7 báo cáo đã phân tích. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-076 | 146 | Quyền xem báo cáo lợi nhuận phải độc lập với quyền xem báo cáo doanh thu. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-077 | 147 | Quyền xem giá vốn, giá nhập và dữ liệu công nợ phải được cấp riêng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-078 | 148 | Quyền xuất dữ liệu không mặc nhiên được cấp khi có quyền xem. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-079 | 149 | Cho phép giới hạn Staff chỉ xem giao dịch do mình phụ trách nếu Admin không cấp quyền xem giao dịch của nhân viên khác. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-080 | 150 | Quyền xem giao dịch của người khác và quyền chỉnh sửa giao dịch của người khác phải tách riêng. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-081 | 151 | Việc cấp quyền không được vượt qua các quy tắc nghiệp vụ, trạng thái chứng từ hoặc giới hạn khóa sổ. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-082 | 153 | Nhân viên không được tự cấp hoặc thay đổi quyền của mình. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-083 | 154 | Backend phải kiểm tra quyền đối với mọi API được bảo vệ, không chỉ ẩn nút trên giao diện. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-084 | 155 | Nhân viên truy cập trực tiếp URL không có quyền phải bị từ chối. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-085 | 156 | Khi thay đổi quyền, hệ thống phải áp dụng quyền mới đối với cả phiên đăng nhập đang hoạt động. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-086 | 157 | Ghi lịch sử tạo tài khoản, chỉnh sửa, đổi quyền, đặt lại mật khẩu, ngừng và kích hoạt lại tài khoản; không ghi mật khẩu vào log. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-087 | 158 | Các thông số MFA, giới hạn đăng nhập sai, thời hạn phiên và chính sách mật khẩu sẽ được đặc tả tập trung tại trang Thiết lập → Bảo mật. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-088 | 160 | Những chức năng đã loại khỏi phạm vi dự án không được xuất hiện trong danh sách phân quyền. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-089 | 161 | Nhân viên ngừng hoạt động vẫn được hiển thị trong bộ lọc lịch sử của hóa đơn, nhập hàng, kiểm kho, sổ quỹ và báo cáo; không được chọn cho giao dịch mới. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
| IDX-USER-090 | 162 | Không thay đổi tên nhân viên đã được lưu trong lịch sử giao dịch chỉ vì hồ sơ nhân viên hiện tại được đổi tên. | [SCR-SETTINGS-USER-001](../../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md); AC/TC từng câu chưa ánh xạ |
