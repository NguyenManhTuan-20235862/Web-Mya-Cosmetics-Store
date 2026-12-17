# Mya Cosmetics — Final Review v1.1 (05/12/2026)

**Trạng thái:** Rà soát tài liệu có giới hạn; chưa hợp nhất toàn bộ Thiết lập, chưa nghiệm thu sản phẩm. Không sửa tài liệu nguồn, mã nguồn hay dữ liệu shop.

## 1. Nguồn và phương pháp
- `docs-spec_system_functional_baseline_v1.0.zip`: 282 mục, CRC hợp lệ; đọc baseline SFB-01–10 và các gate G01–10.
- `docs-spec_settings_goods_baseline_v1.0.zip`: 291 mục, 242 Markdown, 16.017 dòng (đếm cả dòng cuối mỗi file), 32 screen spec Markdown. CRC hợp lệ. Kiểm tra tự động 1.484 lượt liên kết Markdown tương đối (không kiểm anchor/URL ngoài): 17 lượt sai đường dẫn, đều tại `08-system-review/System_Pending_Register_v1.0.md`; file đích tương ứng tồn tại ở nơi khác trong ZIP.
- `docs-spec_settings_print_patch_v1.0.zip`: 3 file, CRC hợp lệ, không trùng đường dẫn với ZIP 291 file; đọc đặc tả PRINT-001 và 85 quyết định, 18 AC sơ bộ, P01–P12. Chưa merge.
- Đối chiếu các BR nguồn, 22 AC hệ thống và final review Thiết lập Hàng hóa; không tuyên bố đã kiểm thủ công từng dòng. Không có quyền đọc ổ D hoặc chạy app. Các quyết định Thiết lập còn lại được xác nhận trong chat, nhưng chưa tìm thấy file baseline riêng tương ứng trong tập gói hiện có.

## 2. Phạm vi và độ đầy đủ
8 module nghiệp vụ ban đầu, 31 màn hình, 30 baseline giới hạn và SCR-ORD-RET-002 vẫn Draft v0.2. Thiết lập Hàng hóa bổ sung một màn trong ZIP 291 file, Mẫu in là bản vá riêng. Thiếu bằng chứng đã hợp nhất Thiết lập Mua hàng, Đơn hàng, Khách hàng, Sổ quỹ, Giao hàng, Thông tin cửa hàng, Quản lý tiền tệ, Quản lý người dùng, Bảo mật, Khóa sổ, Lịch sử thao tác. Không suy diễn chưa có tài liệu trên máy người dùng.

## 3. Phát hiện và việc cần làm
P0 chặn bật nghiệp vụ ghi thực hoặc bảo vệ dữ liệu; P1 cần xử lý trước tích hợp tương ứng; P2 là vệ sinh tài liệu/UI. ID FRV là ID review mới, chưa phải quyết định đã duyệt.

| ID | Mức | Phát hiện / rủi ro | Nguồn hoặc giới hạn | Đề xuất |
|---|---|---|---|---|
| FRV-01 | P0 | Gate xuất kho, cost và tồn âm lịch sử chưa đóng | SFB-01, G01; inventory-rules; BR-IMP2-24; SYS-AC-01–06 | Giữ cấm bán âm; kiểm tra tổng UOM và đồng thời; có đường phục hồi tồn âm cũ được duyệt trước khi mở nhập bù |
| FRV-02 | P0 | RET-002 vẫn Draft; đổi/trả chưa đủ hợp đồng commit | SFB-02, G02; SCR-ORD-RET-002; SYS-AC-07–09 | Hoàn thiện trả theo hóa đơn, nhận/hoàn riêng, cap lũy kế; đổi hàng chờ bù trừ hai chứng từ |
| FRV-03 | P0 | Cọc, payment, công nợ và quỹ có thể nhân đôi nếu tích hợp riêng | SFB-03, G03/G08; BR-REV; BR-CASH; SYS-AC-10–11,18 | Một event tiền thật, allocation riêng, transaction/idempotency; không giả thu khi điều chỉnh nợ |
| FRV-04 | P0 | COD và chuyển hoàn thiếu/hỏng còn ngoại lệ | SFB-04, G04; delivery-rules; SYS-AC-12–13,22 | Tách giao nhận, hàng thực nhận, tiền thực nhận; chống trùng restock/thu; chưa bật ngoại lệ |
| FRV-05 | P0 | Hủy, hồi tố và Khóa sổ chưa có hợp đồng thống nhất | SFB-05, G05; SYS-AC-14; ảnh Khóa sổ; file Thiết lập Khóa sổ chưa tìm thấy | Khóa sổ ưu tiên khi bật, mọi thay đổi kỳ khóa kiểm backend; hủy đã post chỉ khi có reversal hợp lệ, không xóa lịch sử; đối chiếu quyết định Khóa sổ đã duyệt trước chốt chi tiết |
| FRV-06 | P0 | Baseline nhân viên chỉ Admin/Staff, không custom role; ảnh Thiết lập có quản lý vai trò | employee-rules BR-EMP-006,010; SFB-09; 90 đề xuất đã duyệt trong chat nhưng chưa có file tương ứng | Đọc quyết định mới nhất; chốt canonical account/role/permission; kiểm quyền, thu hồi phiên, last admin, MFA và export reauth. Không suy diễn KiotViet là yêu cầu Mya |
| FRV-07 | P0 | Thiết lập bảo mật và nhật ký chưa được tích hợp vào hợp đồng endpoint | G06; PRINT-001 D03–04,45,84–85; ảnh Bảo mật/Lịch sử | Deny by default; xác thực lại khi xuất theo policy; log không chứa bí mật; nhật ký append-only; kiểm quyền cả export, aggregate, in |
| FRV-08 | P1 | Hai basis doanh thu là khác nhau có chủ ý, cần cutoff và tên rõ | SFB-06; revenue-rules; G07; SYS-AC-15 | Dùng cùng nguồn, kỳ, basis, quyền; không đánh đồng cashbook với doanh thu; cost lịch sử chỉ ghép đúng basis |
| FRV-09 | P1 | Precision và snapshot chưa khép kín | SFB-07, G08; SYS-AC-16–17; Thiết lập tiền tệ chưa có file đối chiếu | Chốt precision tiền/đơn vị/giá vốn, phân bổ phần dư xác định; không làm tròn sớm hoặc sửa lịch sử |
| FRV-10 | P1 | Print type đã duyệt nhưng nguồn trả/đổi và tag chưa hoàn tất | PRINT-001 D50–58,83; P01/P02/P10/P12; SFB-02 | Cho phép thiết kế mẫu; chỉ in chứng từ hợp lệ, không bật tạo trả/đổi vì có mẫu; giá vốn/PII theo quyền nguồn; tách metadata shop hiện tại và snapshot giao dịch |
| FRV-11 | P1 | Mã giao dịch, thiết lập giờ giao dịch và policy chung cần canonical | ảnh Thiết lập Đơn hàng; SFB-05/10; thiếu file quyết định | ID bất biến; mã hiển thị unique; thay rule chỉ cho chứng từ mới; không vượt Khóa sổ; phân biệt creator/assignee/actor |
| FRV-12 | P1 | Chưa hợp nhất 11 trang Thiết lập và bản vá Mẫu in | ZIP 291 + patch 3; README/index | Thu hồi nguồn đã duyệt, không dựng lại bằng đoán; merge với traceability, kiểm scope/override, cập nhật inventory/dependency/decision/changelog |
| FRV-13 | P2 | 17 liên kết tương đối hỏng trong Pending Register | Kiểm tra đường dẫn tự động | Sửa link về đúng thư mục, không sửa nội dung quyết định |
| FRV-14 | P2 | Chỉ mục hệ thống cũ phản ánh 31 màn; snapshot lịch sử không cập nhật là hợp lệ nhưng README cần chỉ ra bản mới | README; System_Source_Manifest; SFB-10 | Giữ manifest lịch sử; cập nhật chỉ mục hiện hành sau merge, không ghi đè lịch sử |

## 4. Bảng quy tắc kiểm thử trọng yếu
- SYS-AC-01–22 đã tồn tại, đều SPECIFIED, không phải PASS. Bổ sung các kịch bản sau vào bộ test khi chốt hợp đồng.
- Tồn 2, hai người bán cùng 2: chỉ một lần xuất hợp lệ; tổng tồn không âm; không phiếu thanh toán nội bộ dở dang.
- Đặt 3 khi tồn 2: phiếu đặt không giữ tồn; khi xuất thật phải kiểm lại.
- Cọc 100.000, hóa đơn 300.000: tổng tiền thực nhận 300.000 nếu thu thêm 200.000, không 400.000; cutoff doanh thu theo hợp đồng đủ điều kiện.
- Giao thành công chưa xác nhận COD: không ghi tiền; chuyển hoàn hai lần không nhập kho trùng.
- Trả hàng chưa hoàn tiền: không sinh phiếu chi; cấn nợ không phải thực chi.
- Kỳ khóa: API tạo/sửa/đảo ngày bị từ chối nếu tác động kỳ đã khóa theo policy; phiếu đặt theo ngoại lệ đã duyệt cần đối chiếu file.
- Staff không có quyền giá vốn không được đọc qua report, export, drilldown, template.
- Mẫu HTML chứa script/tải tài nguyên tùy ý: không thực thi; preview dùng dữ liệu giả; in không thay số dư.

## 5. Trình tự đề xuất
1. Hợp nhất docs-spec chính thức, đối chiếu 11 trang Thiết lập, sửa đường dẫn, lập current source index, register Pending có phân loại và chủ sở hữu.
2. Chốt các hợp đồng dùng chung: trạng thái chứng từ, inventory/cost, payment/debt/cash, reversals/lock, RBAC/audit/security, precision, report basis, print data.
3. Technical Design (ERD, API contracts, transaction boundaries, idempotency, permission matrix, error states, migration & reconciliation, backup/restore); song song thiết kế UI không ghi dữ liệu thật.
4. Triển khai theo dependency; test đơn vị và tích hợp, E2E/UAT trên môi trường riêng; không bật tính năng Pending nghiệp vụ chỉ vì có UI.

Không yêu cầu người dùng cung cấp thêm ảnh thiếu ở thời điểm này. Các quyết định đã duyệt vẫn được giữ; các đề xuất mới cần xác nhận hoặc đối chiếu chính xác trước khi chốt.
