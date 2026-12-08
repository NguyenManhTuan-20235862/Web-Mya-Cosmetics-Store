# BR-IC — Nghiệp vụ kiểm kho

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Functional Baseline v1.0 của SCR-IC-001 và SCR-IC-002; chưa production-ready. Quy tắc tồn và giá vốn dùng [BR-INV](inventory-rules.md). Bảng giữ mã gốc; phần kỹ thuật chi tiết và các điểm pending không phải yêu cầu đã xác nhận.


| Mã | Nội dung |
| --- | --- |
| BR-IC-001 | Mã phiếu duy nhất |
| BR-IC-002 | Tiền tố KK; mã sinh khi lưu lần đầu, không sửa; độ dài/sequence pending |
| BR-IC-003 | Một phiếu có nhiều SKU |
| BR-IC-004 | Ngày tạo mới nhất trước |
| BR-IC-005 | Tổng hợp nhất quán chi tiết |
| BR-IC-006 | Giữ dấu tồn âm |
| BR-IC-007 | Bảng cuộn ngang riêng |
| BR-IC-008 | Mỗi dòng kiểm kho đại diện một SKU |
| BR-IC-009 | Tìm SKU chỉ trong phiếu |
| BR-IC-010 | Tìm kiếm không thay đổi dữ liệu |
| BR-IC-011 | Tìm SKU không thay đổi tổng phiếu |
| BR-IC-012 | Click mã SKU mở chi tiết hàng hóa theo quyền |
| BR-IC-013 | Phiếu cân bằng giữ số liệu lịch sử |
| BR-IC-014 | Mặc định 20 phiếu/trang |
| BR-IC-015 | Tùy chọn 10/20/50/100 |
| BR-IC-016 | Checkbox để xuất file |
| BR-IC-017 | Ngôi sao đánh dấu quan trọng |
| BR-IC-018 | Checkbox/ngôi sao không mở chi tiết |
| BR-IC-019 | Đổi lọc/tìm về trang đầu |
| BR-IC-020 | Lưu tồn hệ thống đối chiếu |
| BR-IC-021 | Lưu thực tế |
| BR-IC-022 | Lưu chênh lệch |
| BR-IC-023 | Lưu giá vốn khi cân bằng |
| BR-IC-024 | Không tính lại phiếu cũ theo giá vốn hiện tại |
| BR-IC-025 | Đổi tên/ngừng SKU không mất lịch sử |
| BR-IC-026 | Sửa ghi chú không đổi tồn |
| BR-IC-027 | Không cân bằng lại khi sửa ghi chú |
| BR-IC-028 | Không đổi ngày cân bằng |
| BR-IC-029 | Audit ghi người, thời gian, nội dung trước và sau |
| BR-IC-030 | Lỗi lưu giữ nội dung nhập |
| BR-IC-031 | Backend từ chối sửa trường đã khóa |
| BR-IC-032 | Điều chỉnh tồn trực tiếp có chứng từ |
| BR-IC-033 | Tồn không đổi không sinh phiếu |
| BR-IC-034 | Chỉ sửa thông tin không sinh phiếu |
| BR-IC-035 | Chứng từ và biến động tồn nguyên tử |
| BR-IC-036 | Không tạo phiếu trùng |
| BR-IC-037 | Lưu nguồn tạo phiếu |
| BR-IC-038 | Lưu người và thời điểm |
| BR-IC-039 | Cập nhật Dashboard sau thành công |
| BR-IC-040 | Đánh dấu riêng theo tài khoản |
| BR-IC-041 | Giữ đánh dấu sau tải lại/đăng nhập |
| BR-IC-042 | Ngôi sao tiêu đề bật/tắt lọc quan trọng |
| BR-IC-043 | Đánh dấu không ảnh hưởng trạng thái/tồn |
| BR-IC-044 | Tài khoản khác không bị ảnh hưởng |
| BR-IC-045 | Checkbox tiêu đề chọn trang hiện tại |
| BR-IC-046 | Giữ lựa chọn qua các trang |
| BR-IC-047 | Hiển thị tổng số đã chọn |
| BR-IC-048 | Đổi tìm/lọc xóa lựa chọn |
| BR-IC-049 | Cho phép bỏ chọn tất cả |
| BR-IC-050 | Điều chỉnh giá vốn về sau phải truy vết riêng |
| BR-IC-051 | Không âm thầm ghi đè snapshot |
| BR-IC-052 | Sao chép cả ba trạng thái |
| BR-IC-053 | Không sao chép thực tế |
| BR-IC-054 | Không dùng giá vốn lịch sử làm giá mới |
| BR-IC-055 | Không sao chép ghi chú |
| BR-IC-056 | Chỉ tạo bản ghi khi lưu tạm/hoàn thành |
| BR-IC-057 | Cảnh báo SKU ngừng kinh doanh |
| BR-IC-058 | Xử lý SKU không hợp lệ trước khi hoàn thành |
| BR-IC-059 | Không tự loại SKU không thông báo |
| BR-IC-060 | Không thay đổi phiếu gốc |
| BR-IC-061 | Không ghi audit khi ghi chú không đổi |
| BR-IC-062 | Phát hiện xung đột sửa ghi chú |
| BR-IC-063 | Điều chỉnh trực tiếp tạo BALANCED khi đủ quyền |
| BR-IC-064 | Tồn đầu >0 có chứng từ |
| BR-IC-065 | Một điều chỉnh tự động chỉ một hoạt động chính Dashboard |

## Công thức
- Mỗi dòng đã kiểm: ΔQ = Q_thực tế − Q_đối chiếu; thực tế null là chưa kiểm, không phải 0. Số đếm thực tế không âm (baseline đề xuất); tồn đối chiếu có thể âm.
- Tổng SL thực tế = tổng số đếm đã nhập; SL lệch tăng = tổng max(ΔQ,0); SL lệch giảm = tổng max(−ΔQ,0). Chênh lệch ròng = tăng − giảm; tổng độ lệch = tăng + giảm.
- C_i là giá vốn đơn vị Inventory xác định tại thời điểm cân bằng. Tổng thực tế = Σ(Q_thực tế × C_i); tổng giá trị tăng = Σ(max(ΔQ,0) × C_i); tổng giá trị giảm = Σ(max(−ΔQ,0) × C_i). Giá trị ròng = tăng − giảm; tổng độ lệch giá trị = tăng + giảm.
- **Đã chốt IC-DEC-21/22:** Tổng chênh lệch dùng ròng; Tổng giá trị lệch dùng ròng có dấu. DEP-IC-016/017 đóng về công thức; nguồn giá vốn tồn âm vẫn pending DEP-IC-003. Phiếu có tăng 16, giảm 5 cho kết quả ròng 11 và độ lệch 21. Ví dụ giá trị tăng 1.920.000, giảm 1.000.000: ròng 920.000, độ lệch 2.920.000.
- Công thức tiền chỉ áp dụng khi giá vốn hợp lệ; tồn âm/nhập bù/định giá lại phải dùng kết quả từ Inventory. Giá trị thiếu hiển thị chưa xác định, không gán 0; phiếu tạm có thể hiển thị tạm tính, phiếu cân bằng lưu snapshot.
- Ví dụ: tồn -5, thực tế 11, chênh +16; sau đó đổi giá vốn 120.000 lên 150.000 không làm thay đổi phiếu đã chốt.
- Tổng lượng qua SKU khác đơn vị chỉ là chỉ số quản trị; quy đổi về đơn vị cơ sở khi chốt DEP-DASH-005/006.

## Vòng đời
DRAFT không tác động tồn; BALANCED ghi biến động một lần sau commit; CANCELLED giữ lịch sử. Hủy DRAFT không đổi tồn. Cấm hủy BALANCED trong baseline; lập phiếu mới nếu sai; DEP-IC-004 chỉ dành cho khả năng hủy tương lai. Cho phép hoàn thành trực tiếp từ màn lập phiếu, nhưng điều kiện chi tiết, snapshot và xử lý xung đột theo SCR-IC-002; triển khai đồng thời còn phụ thuộc Inventory. Nguồn MANUAL, PRODUCT_ADJUSTMENT, COPIED; PRODUCT_INITIAL_STOCK dự kiến nếu loại chứng từ là phiếu kiểm kho. Chi tiết thao tác tham chiếu Feature Spec.


## Quy tắc bổ sung từ SCR-IC-002 và xác nhận 21–25

| Mã | Nội dung |
|---|---|
| BR-IC-066 | Tổng chênh lệch = tổng lệch tăng − tổng lệch giảm (ròng, có dấu); tổng độ lệch là chỉ số khác. |
| BR-IC-067 | Giá trị lệch từng dòng = ΔQ × giá vốn hợp lệ Inventory; Tổng giá trị lệch = Σ giá trị lệch có dấu; không dùng giá bán. |
| BR-IC-068 | Giá vốn tạm tính nếu có; chốt snapshot khi cân bằng; giá vốn thiếu hiển thị chưa xác định, không gán 0; nếu thiếu định giá cần thiết không cho cân bằng production. |
| BR-IC-069 | Import chỉ XLSX; cột bắt buộc Mã SKU và Số lượng thực tế; ô thực tế trống là null. |
| BR-IC-070 | SKU không tồn tại, trùng trong file, thực tế âm/sai độ chính xác ĐVT là lỗi; số 0 hợp lệ. |
| BR-IC-071 | Validate toàn bộ file trước khi sửa bảng; có lỗi thì báo dòng/cột/lý do, không áp dụng dữ liệu. |
| BR-IC-072 | SKU đã có trong phiếu phải xác nhận trước khi ghi đè. |
| BR-IC-073 | Nhập thành công chỉ cập nhật bảng kiểm đếm, không tự lưu hoặc cân bằng. |
| BR-IC-074 | Cấm hủy BALANCED ở UI và backend trong baseline; sửa sai bằng phiếu mới. |
| BR-IC-075 | Mỗi SKU duy nhất, mới thêm null; chọn lại focus dòng cũ; số đếm 0 hợp lệ, âm sai, theo ĐVT. |
| BR-IC-076 | Lưu tạm có ít nhất một SKU, cho null; hoàn thành cần kiểm hết, hộp xác nhận. Khi tồn thay đổi, cảnh báo và kiểm đếm lại theo phiên bản mới; kiểm tra toàn bộ phiên bản tại commit, rollback toàn bộ nếu xung đột; chống ghi lặp. |
| BR-IC-077 | Mã sinh khi lưu lần đầu; ngày giờ và người tạo do hệ thống ghi, không sửa. |
| BR-IC-078 | SKU ngừng kinh doanh còn tồn được kiểm khi sao chép, có cảnh báo. SKU không còn tồn chưa có quy tắc riêng. |
| BR-IC-079 | Lọc nhóm chỉ lọc gợi ý; giá gợi ý là giá bán hiện tại; tạo SKU thành công tự thêm với thực tế null. |
| BR-IC-080 | Rời trang có thay đổi chưa lưu phải xác nhận; Kiểm gần đây phản ánh SKU vừa kiểm; panel thu gọn/mở rộng. |

Với phiếu chưa kiểm hết, tổng chỉ phản ánh các dòng đã kiểm và phải phân biệt tạm tính/chưa đầy đủ. Không biến giá trị chưa biết thành 0. Độ chính xác tiền/ĐVT, quy đổi và định giá đặc biệt thuộc Inventory/Product. Cơ chế versioning/transaction là đề xuất triển khai an toàn cho yêu cầu đã xác nhận; chưa xác định API/DB cụ thể.

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.
