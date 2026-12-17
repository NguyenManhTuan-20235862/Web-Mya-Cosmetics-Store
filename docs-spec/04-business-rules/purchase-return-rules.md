# BR-RET — 68 quyết định Trả hàng nhập

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Trạng thái:** Functional Baseline v1.0 giới hạn · 02/12/2026. 68 quyết định đã xác nhận, kể cả các quyết định hoãn; không phải đặc tả hành vi KiotViet đã kiểm chứng hoặc nghiệm thu production. Một shop, một kho. Không triển khai nhánh Pending.

| ID | Nội dung | Quy tắc đã xác nhận |
|---|---|---|
| BR-RET-01 / RET-D01 | Sắp xếp | Phiếu có ngày tạo mới nhất lên đầu; thứ tự ổn định khi trùng thời gian. |
| BR-RET-02 / RET-D02 | Phân trang | Mặc định 20; lựa chọn 10/20/50/100. |
| BR-RET-03 / RET-D03 | Đánh dấu sao | Riêng tài khoản; sao tiêu đề lọc phiếu đã đánh dấu. |
| BR-RET-04 / RET-D04 | Checkbox | Chỉ chọn phục vụ xuất file; không hủy hàng loạt. |
| BR-RET-05 / RET-D05 | Selection | Giữ qua trang; xóa khi đổi tìm kiếm hoặc bộ lọc. |
| BR-RET-06 / RET-D06 | Inline | Chỉ một phiếu mở tại một thời điểm; bố cục chi tiết thực tế Pending. |
| BR-RET-07 / RET-D07 | Cấu hình cột | Riêng tài khoản; tối thiểu một cột; khôi phục mặc định. |
| BR-RET-08 / RET-D08 | Chi nhánh | Bỏ vì một cửa hàng, một kho. |
| BR-RET-09 / RET-D09 | Cột bổ sung | Mã NCC và Giá trị trả hàng mặc định ẩn; đây là đề xuất đã duyệt, không có trong ảnh. |
| BR-RET-10 / RET-D10 | Trạng thái | Mặc định Phiếu tạm + Đã trả hàng; không chọn trạng thái nào là tất cả. |
| BR-RET-11 / RET-D11 | Thời gian | Tháng này mặc định; lọc theo ngày trả; preset chung và tùy chỉnh. |
| BR-RET-12 / RET-D12 | Nhân viên | Người tạo/người trả độc lập, đa chọn, có nhân viên ngừng hoạt động trong lịch sử. |
| BR-RET-13 / RET-D13 | Tìm kiếm | Như Nhập hàng; AND giữa trường, OR mã/tên; không dấu; giữ điều kiện khi thu gọn. |
| BR-RET-14 / RET-D14 | Xuất file | Excel/CSV; có chọn xuất các phiếu chọn, không chọn xuất toàn tập lọc. |
| BR-RET-15 / RET-D15 | Chi tiết tham chiếu | Bố cục thực tế chưa có ảnh, Pending. |
| BR-RET-16 / RET-D16 | Toolbar khác | Bánh răng và dấu hỏi Pending. |
| BR-RET-17 / RET-D17 | Phiếu nhập gốc | Bắt buộc một phiếu nhập đã hoàn thành. |
| BR-RET-18 / RET-D18 | Điểm vào từ danh sách | + Trả hàng nhập mở bước chọn phiếu nhập gốc trước khi lập. |
| BR-RET-19 / RET-D19 | Điểm vào từ Nhập hàng | Tự liên kết phiếu nhập đang mở nếu đủ điều kiện. |
| BR-RET-20 / RET-D20 | Không có nguồn | Trả không có phiếu nhập gốc Pending, không bật. |
| BR-RET-21 / RET-D21 | NCC | Kế thừa NCC của phiếu gốc, khóa không cho đổi. |
| BR-RET-22 / RET-D22 | Tạo NCC | Dùng modal chung nếu cần ở luồng khác; ẩn dấu + trong luồng trả có phiếu gốc. |
| BR-RET-23 / RET-D23 | Mã phiếu | Tự sinh duy nhất khi lưu lần đầu, bất biến. |
| BR-RET-24 / RET-D24 | Người trả | Mặc định nhân viên hiện tại, cho chọn người đang hoạt động khác. |
| BR-RET-25 / RET-D25 | Ngày trả | Mặc định hiện tại, chỉ sửa khi tạm, không cho ngày tương lai. |
| BR-RET-26 / RET-D26 | Người tạo | Tự động ghi nhận, bất biến. |
| BR-RET-27 / RET-D27 | Tìm hàng | Chỉ tìm dòng thuộc phiếu gốc, mã/tên/barcode, F3. |
| BR-RET-28 / RET-D28 | Trùng dòng | Thêm lại cùng dòng nhập gốc tăng lượng; không gộp khác dòng gốc. |
| BR-RET-29 / RET-D29 | Ghi chú | Có ghi chú dòng và toàn phiếu. |
| BR-RET-30 / RET-D30 | Đơn vị | Giữ đơn vị và hệ số quy đổi snapshot gốc. |
| BR-RET-31 / RET-D31 | SKU ngừng kinh doanh | Vẫn cho trả nếu thuộc nguồn và đủ tồn. |
| BR-RET-32 / RET-D32 | Mặc định lượng | 1 nếu phù hợp precision và lượng còn được trả. |
| BR-RET-33 / RET-D33 | Trả từng phần | Cho phép nhiều phiếu trả, theo dõi lượng đã trả lũy kế. |
| BR-RET-34 / RET-D34 | Giới hạn | Không vượt lượng còn được trả theo nguồn hoặc tồn vật lý thực tế. |
| BR-RET-35 / RET-D35 | Tồn âm | Không cho hoàn thành nếu dẫn đến tồn âm. |
| BR-RET-36 / RET-D36 | Đơn giá trả | Dựa trên giá nhập ròng gốc sau phân bổ giảm giá. |
| BR-RET-37 / RET-D37 | Sửa giá | Không cho sửa tay. |
| BR-RET-38 / RET-D38 | Giảm giá | Không áp dụng giảm giá mới. |
| BR-RET-39 / RET-D39 | Làm tròn | Phân bổ lũy kế, xử lý phần dư ở lần cuối, không vượt giá trị nhập gốc. |
| BR-RET-40 / RET-D40 | Hàng tặng | Cho trả dòng giá 0, giảm tồn nhưng không phát sinh giá trị trả. |
| BR-RET-41 / RET-D41 | Cột tài chính | Bổ sung Đơn giá trả và Thành tiền, chỉ đọc. |
| BR-RET-42 / RET-D42 | Giá vốn xuất | Giá vốn bình quân hiện tại của SKU, không hồi tố. |
| BR-RET-43 / RET-D43 | Chênh lệch | Theo dõi riêng giá trị trả và giá vốn xuất; hạch toán chi tiết Pending. |
| BR-RET-44 / RET-D44 | Giá nhập cuối | Không đổi khi trả hàng. |
| BR-RET-45 / RET-D45 | Giá bán | Không tự đổi bảng giá chung/phụ. |
| BR-RET-46 / RET-D46 | Giá trị trả | Tổng thành tiền các dòng. |
| BR-RET-47 / RET-D47 | Cấn công nợ | Cấn nợ dương hiện tại cùng NCC, tối đa số nợ đang có. |
| BR-RET-48 / RET-D48 | NCC hoàn tiền | Phần còn lại nhận tiền mặt hoặc chuyển khoản. |
| BR-RET-49 / RET-D49 | Phiếu thu | Chỉ tạo khi thực tế nhận tiền, liên kết, chống trùng. |
| BR-RET-50 / RET-D50 | Chưa hoàn đủ | Khoản phải thu NCC Pending; chặn nếu còn phần dư chưa nhận ngoài phạm vi. |
| BR-RET-51 / RET-D51 | Tổng mua NCC | Tổng mua gộp không đổi; Tổng mua trừ trả giảm theo phiếu trả hoàn thành trong kỳ. |
| BR-RET-52 / RET-D52 | Dashboard | Cập nhật tồn, giá trị tồn; tiền hoàn không là doanh thu bán hàng. |
| BR-RET-53 / RET-D53 | Lưu tạm | Có nguồn và ít nhất một dòng; không có side effect tồn/giá vốn/nợ. |
| BR-RET-54 / RET-D54 | Hoàn thành | Kiểm tra lại nguồn, lượng, tồn, nợ; xác nhận trước ghi. |
| BR-RET-55 / RET-D55 | Nhất quán | Chứng từ, tồn, nợ và Sổ quỹ cùng thành công hoặc cùng thất bại. |
| BR-RET-56 / RET-D56 | Chống trùng | Idempotency và kiểm soát trả đồng thời không vượt lượng. |
| BR-RET-57 / RET-D57 | Phiếu hoàn thành | Khóa nghiệp vụ, chỉ sửa ghi chú nếu có quyền và audit. |
| BR-RET-58 / RET-D58 | Hủy tạm | Cho phép sau xác nhận, giữ lịch sử. |
| BR-RET-59 / RET-D59 | Hủy hoàn thành | Pending; không cho thực thi. |
| BR-RET-60 / RET-D60 | Sao chép | Bản nháp mới, kiểm tra lượng còn được trả, không sao chép tài chính. |
| BR-RET-61 / RET-D61 | Import XLSX | Định danh dòng nhập gốc, số lượng, ghi chú; không import giá tùy ý. |
| BR-RET-62 / RET-D62 | Kiểm tra import | Preview toàn file, lỗi từng dòng, có lỗi không áp dụng. |
| BR-RET-63 / RET-D63 | In | Tự in sau hoàn thành, mặc định tắt, 1–10 bản; lỗi in không rollback. |
| BR-RET-64 / RET-D64 | Hiển thị | Ảnh hàng, lọc dòng hiện có, sắp xếp; riêng tài khoản. |
| BR-RET-65 / RET-D65 | Tùy chọn chưa rõ | Thêm dòng/giảm giá Pending hành vi thực tế; không bật giảm giá mới. |
| BR-RET-66 / RET-D66 | Icon chưa rõ | Quét mã và dấu ! Pending. |
| BR-RET-67 / RET-D67 | Rời trang | Cảnh báo thay đổi chưa lưu. |
| BR-RET-68 / RET-D68 | Phân quyền | Tách tạo/lưu tạm/hoàn thành/xem giá vốn/nhận tiền/hủy. |

Công thức, trạng thái và ví dụ tại [SCR-PUR-RET-002](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md); danh sách tại [SCR-PUR-RET-001](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

NCC thực trả tiền mới tạo phiếu thu; cấn nợ không sinh tiền. Nợ âm/receivable và reversal vẫn Pending. Không đổi kho trực tiếp từ voucher. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).
